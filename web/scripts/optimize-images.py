#!/usr/bin/env python3
"""Optimize battlecatsinfo site images into WebP (plus downscaled variants).

Source images live on the server at /var/www/battlecats/img (PNG only).  This
script converts every PNG to WebP and, for larger images, also emits narrower
variants named "<stem>@<width>.webp" so cards / banners can download a small
file instead of the full-size artwork.

Requires Pillow:  python -m pip install pillow

Usage:
    python optimize_battlecats_images.py --src <img-dir> --out <out-dir>

The output tree mirrors the source tree (u/358/2.webp, e/1/0.webp, ...).
Deployment (see deploy_battlecats_vue.sh) extracts it under
/var/www/battlecats-opt/img-opt/v2/ and nginx serves it at /img-opt/v2/.
"""
from __future__ import annotations

import argparse
import io
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    sys.exit("Pillow is required: python -m pip install pillow")

DEFAULT_WIDTHS = (160, 320, 640)
IMAGE_EXTS = {".png", ".jpg", ".jpeg"}


def encode_webp(img: Image.Image, quality: int) -> bytes:
    buf = io.BytesIO()
    # Keep transparency; lossless=False (lossy) with alpha is supported for RGBA.
    img.save(buf, "WEBP", quality=quality, method=6)
    return buf.getvalue()


def convert_one(task: tuple[Path, Path, Path, int, tuple[int, ...]]) -> dict:
    src_path, src_root, out_root, quality, widths = task
    rel = src_path.relative_to(src_root)
    out_base = out_root / rel.with_suffix(".webp")
    stat = {
        "src": src_path,
        "orig": src_path.stat().st_size,
        "base": 0,
        "variants": 0,
        "skipped": False,
    }

    try:
        with Image.open(src_path) as raw:
            raw.load()
            if raw.mode in ("RGBA", "LA") or (raw.mode == "P" and "transparency" in raw.info):
                img = raw.convert("RGBA")
            else:
                img = raw.convert("RGB")
            w, h = img.size
            base_data = encode_webp(img, quality)
            if len(base_data) >= stat["orig"]:
                # PNG is already smaller; leave it to nginx's /img/ fallback.
                stat["skipped"] = True
                return stat

            out_base.parent.mkdir(parents=True, exist_ok=True)
            out_base.write_bytes(base_data)
            stat["base"] = len(base_data)

            variant_total = 0
            for vw in widths:
                if w <= vw + 8:
                    continue
                vh = max(1, round(h * vw / w))
                resized = img.resize((vw, vh), Image.LANCZOS)
                vdata = encode_webp(resized, quality)
                if len(vdata) >= len(base_data):
                    continue
                vpath = out_base.with_name(f"{out_base.stem}@{vw}.webp")
                vpath.write_bytes(vdata)
                variant_total += len(vdata)
            stat["variants"] = variant_total
    except Exception as ex:  # noqa: BLE001 - report per-file failure
        stat["error"] = f"{src_path}: {ex}"
    return stat


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", required=True, help="source image directory (e.g. /var/www/battlecats/img)")
    ap.add_argument("--out", required=True, help="output directory for .webp files")
    ap.add_argument("--quality", type=int, default=80, help="WebP quality (default: 80)")
    ap.add_argument(
        "--variants",
        default=",".join(str(w) for w in DEFAULT_WIDTHS),
        help="comma-separated variant widths (default: 160,320,640)",
    )
    ap.add_argument("--jobs", type=int, default=4, help="parallel workers (default: 4)")
    args = ap.parse_args()

    src_root = Path(args.src).resolve()
    out_root = Path(args.out).resolve()
    if not src_root.is_dir():
        sys.exit(f"[FAIL] source directory not found: {src_root}")
    if src_root == out_root:
        sys.exit("[FAIL] --src and --out must be different directories")
    widths = tuple(sorted({int(w) for w in args.variants.split(",") if w.strip()}))
    if not widths:
        sys.exit("[FAIL] --variants is empty")

    files = sorted(
        p for p in src_root.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    )
    if not files:
        sys.exit(f"[FAIL] no images found under {src_root}")

    out_root.mkdir(parents=True, exist_ok=True)
    tasks = [(p, src_root, out_root, args.quality, widths) for p in files]
    t0 = time.time()
    results = []
    errors = []
    with ThreadPoolExecutor(max_workers=max(1, args.jobs)) as pool:
        for i, stat in enumerate(pool.map(convert_one, tasks), 1):
            results.append(stat)
            if "error" in stat:
                errors.append(stat["error"])
            if i % 400 == 0 or i == len(tasks):
                print(f"  processed {i}/{len(tasks)} ({time.time() - t0:.1f}s)", flush=True)

    converted = [r for r in results if r["base"]]
    skipped = [r for r in results if r["skipped"]]
    base_bytes = sum(r["base"] for r in converted)
    variant_bytes = sum(r["variants"] for r in converted)
    orig_bytes = sum(r["orig"] for r in results)
    variant_count = sum(1 for r in converted if r["variants"])
    total_opt = base_bytes + variant_bytes

    print()
    print(f"[ OK ] source images : {len(results)} ({orig_bytes / 1024 / 1024:.2f} MB)")
    print(f"[ OK ] converted     : {len(converted)} base WebP + {variant_count} with variants "
          f"({variant_bytes} variant bytes)")
    print(f"[ OK ] optimized size: {total_opt / 1024 / 1024:.2f} MB "
          f"(base {base_bytes / 1024 / 1024:.2f} MB) "
          f"-> {total_opt / orig_bytes * 100:.1f}% of original")
    if skipped:
        print(f"[WARN] skipped (WebP not smaller): {len(skipped)}")
    if errors:
        for e in errors[:10]:
            print(f"[FAIL] {e}", file=sys.stderr)
        print(f"[FAIL] {len(errors)} file(s) failed", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())