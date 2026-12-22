#!/usr/bin/env python3
"""Mirror external gacha/collab artwork into the site as local WebP files.

The upstream data references banners and thumbnails on third-party hosts
(i.imgur.com, i.meee.com.tw, truth.bahamut.com.tw).  Those hosts are slow,
blocked, or return errors on some networks, which leaves cards blank forever.
This script downloads each external image once (through the local proxy by
default), converts it to WebP, writes it under web/public/ext-img/v1/ and
updates web/src/data/externalImages.json (URL -> /ext-img/v1/<hash>.webp).

Usage:
    python scripts/mirror-external-images.py
    python scripts/mirror-external-images.py --proxy http://127.0.0.1:7897
    python scripts/mirror-external-images.py --no-proxy --refresh

After running this script, rerun `node scripts/build-data.mjs` (or
`npm run data`) so generated JSON points at the mirrored files.  Cached
original downloads live in web/.cache/external-images/ (git-ignored).
"""
from __future__ import annotations

import argparse
import concurrent.futures
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    sys.exit("Pillow is required: python -m pip install pillow")

WEB_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = WEB_DIR / "public" / "data"
PUBLIC_ROOT = WEB_DIR / "public"
MIRROR_PREFIX = "/ext-img/v1"
OUT_DIR = PUBLIC_ROOT / MIRROR_PREFIX.lstrip("/")
MANIFEST_PATH = WEB_DIR / "src" / "data" / "externalImages.json"
CACHE_DIR = WEB_DIR / ".cache" / "external-images"
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".gif", ".webp")
DEFAULT_PROXY = "http://127.0.0.1:7897"


def is_external_image(value: object) -> bool:
    if not isinstance(value, str):
        return False
    if not value.startswith(("http://", "https://")):
        return False
    path = value.split("?", 1)[0].split("#", 1)[0].lower()
    return path.endswith(IMAGE_EXTS)


def collect_urls() -> list[str]:
    files = [DATA_DIR / "gachas.json", DATA_DIR / "collabs.json"]
    for sub in ("gacha", "collab"):
        folder = DATA_DIR / sub
        if folder.is_dir():
            files.extend(sorted(folder.glob("*.json")))

    urls: set[str] = set()

    def walk(node: object) -> None:
        if isinstance(node, dict):
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)
        elif is_external_image(node):
            urls.add(node)  # type: ignore[arg-type]

    for path in files:
        if not path.exists():
            continue
        walk(json.loads(path.read_text(encoding="utf-8")))
    return sorted(urls)


def download(url: str, dest: Path, proxy: str | None) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    curl = shutil.which("curl")
    if curl:
        cmd = [
            curl,
            "-fsSL",
            "--retry",
            "5",
            "--retry-all-errors",
            "--max-time",
            "90",
            "-A",
            "Mozilla/5.0",
            "-o",
            str(tmp),
            url,
        ]
        if proxy:
            cmd[2:2] = ["--proxy", proxy]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            tmp.unlink(missing_ok=True)
            raise RuntimeError(result.stderr.strip()[-300:] or f"curl exit {result.returncode}")
        tmp.replace(dest)
        return

    # Fallback for machines without curl (uses urllib + optional proxy).
    import urllib.request

    handlers = []
    if proxy:
        handlers.append(urllib.request.ProxyHandler({"http": proxy, "https": proxy}))
    opener = urllib.request.build_opener(*handlers)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with opener.open(req, timeout=90) as resp:
        data = resp.read()
    tmp.write_bytes(data)
    tmp.replace(dest)


def convert_to_webp(src: Path, dest: Path, quality: int) -> tuple[int, int]:
    with Image.open(src) as raw:
        raw.load()
        if raw.mode in ("RGBA", "LA") or (raw.mode == "P" and "transparency" in raw.info):
            img = raw.convert("RGBA")
        else:
            img = raw.convert("RGB")
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix(dest.suffix + ".tmp")
        img.save(tmp, "WEBP", quality=quality, method=6)
        tmp.replace(dest)
        return img.size


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument(
        "--proxy",
        default=os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY") or DEFAULT_PROXY,
        help=f"HTTP proxy for downloads (default: {DEFAULT_PROXY}; env HTTPS_PROXY/HTTP_PROXY override)",
    )
    ap.add_argument("--no-proxy", action="store_true", help="download directly without a proxy")
    ap.add_argument("--refresh", action="store_true", help="re-download cached source images")
    ap.add_argument("--quality", type=int, default=80, help="WebP quality (default: 80)")
    ap.add_argument("--jobs", type=int, default=6, help="parallel download workers (default: 6)")
    args = ap.parse_args()
    proxy = None if args.no_proxy else args.proxy

    urls = collect_urls()
    if not urls:
        print("[WARN] no external image URLs found; run scripts/build-data.mjs first")
        return 0

    try:
        old_manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        old_manifest = {}
    old_manifest = old_manifest if isinstance(old_manifest, dict) else {}

    entries: dict[str, str] = {}
    errors: list[str] = []
    downloaded = 0
    converted = 0
    t0 = time.time()

    def process(url: str) -> tuple[str, str]:
        nonlocal downloaded, converted
        key = hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
        rel = f"{MIRROR_PREFIX}/{key}.webp"
        dest = PUBLIC_ROOT / rel.lstrip("/")
        cached = CACHE_DIR / f"{key}.orig"

        if dest.exists() and not args.refresh and old_manifest.get(url) == rel:
            return url, rel

        if not cached.exists() or args.refresh:
            download(url, cached, proxy)
            downloaded += 1
        convert_to_webp(cached, dest, args.quality)
        converted += 1
        return url, rel

    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        futures = {pool.submit(process, url): url for url in urls}
        for fut in concurrent.futures.as_completed(futures):
            url = futures[fut]
            try:
                u, rel = fut.result()
                entries[u] = rel
            except Exception as ex:  # noqa: BLE001 - report per-URL failure
                errors.append(f"{url}: {ex}")

    if errors:
        for err in errors[:20]:
            print(f"[FAIL] {err}", file=sys.stderr)
        print(f"[FAIL] {len(errors)} image(s) failed; manifest not updated", file=sys.stderr)
        return 2

    # Prune images no longer referenced by the data.
    keep = {Path(rel).name for rel in entries.values()}
    removed = 0
    if OUT_DIR.is_dir():
        for path in OUT_DIR.glob("*.webp"):
            if path.name not in keep:
                path.unlink()
                removed += 1

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(
        json.dumps(dict(sorted(entries.items())), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    total_bytes = sum((PUBLIC_ROOT / rel.lstrip("/")).stat().st_size for rel in entries.values())
    elapsed = time.time() - t0
    print(f"[ OK ] {len(entries)} external image URLs mirrored -> {MANIFEST_PATH.relative_to(WEB_DIR)}")
    print(f"[ OK ] downloaded {downloaded}, converted {converted}, pruned {removed} ({elapsed:.1f}s)")
    print(f"[ OK ] mirror size: {total_bytes / 1024 / 1024:.2f} MB in {OUT_DIR.relative_to(WEB_DIR)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())