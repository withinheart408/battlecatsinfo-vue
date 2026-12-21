// Post-build step: bundle the mobile-enhance overlay + pinyin dictionary into
// dist/assets (content-hashed so /assets/ immutable caching stays safe) and
// inject its stylesheet/script tags into dist/index.html.
//
// The overlay is an optional, additive layer: it handles the mobile layout
// tweaks, instant home search, pinyin search toggles and the live-search IME
// workaround. The Vue app itself exposes TextSearcher/stagePageHref through
// window.__bcSearchModule so the overlay never hardcodes a hashed chunk name.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const distDir = path.join(webDir, 'dist')
const assetsDir = path.join(distDir, 'assets')
const overlayDir = path.join(webDir, 'overlay')
const indexPath = path.join(distDir, 'index.html')

function fail(message) {
  console.error(`[apply-enhancements] ${message}`)
  process.exit(1)
}

if (!fs.existsSync(indexPath) || !fs.existsSync(assetsDir)) {
  fail('dist/ not found; run vite build first')
}

const shortHash = (content, len = 8) =>
  crypto.createHash('sha256').update(content).digest('hex').slice(0, len)

// 1. Pinyin dictionary: keep a content-hashed filename and point the overlay at it.
const pinyinContent = fs.readFileSync(path.join(overlayDir, 'pinyin-data.json'))
const pinyinName = `pinyin-data.${shortHash(pinyinContent, 10)}.json`
fs.writeFileSync(path.join(assetsDir, pinyinName), pinyinContent)

let overlayJs = fs.readFileSync(path.join(overlayDir, 'mobile-enhance.js'), 'utf8')
if (/\/assets\/search-[A-Za-z0-9_.-]+\.js/.test(overlayJs)) {
  fail('overlay still references a hardcoded search chunk')
}
overlayJs = overlayJs.replace(
  /\/assets\/pinyin-data\.[0-9a-f]+\.json/g,
  `/assets/${pinyinName}`,
)
if (!overlayJs.includes(`/${pinyinName}`)) {
  fail('overlay does not reference pinyin data')
}

// 2. Emit content-hashed overlay assets.
const overlayCss = fs.readFileSync(path.join(overlayDir, 'mobile-enhance.css'), 'utf8')
const cssName = `mobile-enhance.${shortHash(overlayCss, 8)}.css`
const jsName = `mobile-enhance.${shortHash(overlayJs, 8)}.js`
fs.writeFileSync(path.join(assetsDir, cssName), overlayCss)
fs.writeFileSync(path.join(assetsDir, jsName), overlayJs)

// 3. Inject tags into index.html (idempotent across repeated runs).
let html = fs.readFileSync(indexPath, 'utf8')
html = html.replace(/[ \t]*<link[^>]*href="\/assets\/mobile-enhance\.[^"]+"[^>]*>\r?\n?/g, '')
html = html.replace(/[ \t]*<script[^>]*src="\/assets\/mobile-enhance\.[^"]+"[^>]*><\/script>\r?\n?/g, '')
if (!html.includes('</head>') || !html.includes('</body>')) {
  fail('index.html is missing </head> or </body>')
}
html = html.replace('</head>', `    <link rel="stylesheet" href="/assets/${cssName}" />\n  </head>`)
html = html.replace('</body>', `    <script defer src="/assets/${jsName}"></script>\n  </body>`)
fs.writeFileSync(indexPath, html)

console.log(`[apply-enhancements] pinyin -> ${pinyinName}`)
console.log(`[apply-enhancements] overlay -> ${cssName}, ${jsName}`)