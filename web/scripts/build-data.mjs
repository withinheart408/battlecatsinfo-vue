// Generates the data + code artifacts the Vue app needs from the legacy build.
//
//   node scripts/build-data.mjs            full rebuild (runs ../build.js first)
//   node scripts/build-data.mjs --if-missing   skip when outputs already exist
//
// Outputs (all git-ignored):
//   public/data/*.json, public/data/gacha/*.json, public/data/collab/*.json
//   src/domain/generated/{unit.mjs,search.mjs,zh_conv_table.mjs}
//   src/generated/{parser.js,parser.d.ts,options.json}
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = path.resolve(webDir, '..')
const outDir = path.join(repoRoot, '_out')
const dataDir = path.join(repoRoot, 'data')
const templateDir = path.join(repoRoot, 'template')

const publicData = path.join(webDir, 'public', 'data')
const domainOut = path.join(webDir, 'src', 'domain', 'generated')
const srcOut = path.join(webDir, 'src', 'generated')

const ifMissing = process.argv.includes('--if-missing')

const checkFiles = [
  path.join(publicData, 'cat.json'),
  path.join(publicData, 'gachas.json'),
  path.join(publicData, 'collabs.json'),
  path.join(publicData, 'map.json'),
  path.join(publicData, 'stage.json'),
  path.join(publicData, 'stage_scheme.json'),
  path.join(publicData, 'rewards.json'),
  path.join(publicData, 'stage_categories.json'),
  path.join(domainOut, 'unit.mjs'),
  path.join(domainOut, 'search.mjs'),
  path.join(domainOut, 'zh_conv_table.mjs'),
  path.join(domainOut, 'common.mjs'),
  path.join(domainOut, 'common.d.mts'),
  path.join(srcOut, 'parser.js'),
  path.join(srcOut, 'options.json'),
]

if (ifMissing && checkFiles.every(f => fs.existsSync(f))) {
  // Keep the hand-written shim/declarations in sync even when the heavy legacy
  // build is skipped. Without this, local typecheck/tests could silently use
  // stale copies after editing src/domain/common.mjs or *.d.mts.
  for (const name of ['common.mjs', 'common.d.mts', 'unit.d.mts', 'search.d.mts', 'zh_conv_table.d.mts']) {
    const src = path.join(webDir, 'src', 'domain', name)
    const dest = path.join(domainOut, name)
    if (fs.existsSync(src) && (!fs.existsSync(dest) || fs.readFileSync(src, 'utf8') !== fs.readFileSync(dest, 'utf8'))) {
      fs.copyFileSync(src, dest)
    }
  }
  process.exit(0)
}

function log(msg) {
  console.log(`[build-data] ${msg}`)
}

function copyJson(src, dest) {
  const data = JSON.parse(fs.readFileSync(src, 'utf8'))
  fs.writeFileSync(dest, JSON.stringify(data), 'utf8')
}

function parseTsv(text) {
  const rows = text.split('\n').filter(Boolean).map(row => row.split('\t'))
  const fields = rows.shift()
  return rows.map(cols => Object.fromEntries(fields.map((f, i) => [f, cols[i]])))
}

// 1. Run the legacy static-site build -> _out/
log('running legacy build (node build.js)')
execFileSync(process.execPath, ['build.js'], { cwd: repoRoot, stdio: 'inherit' })

// 2. Runtime JSON for the SPA -> public/data/
fs.rmSync(publicData, { recursive: true, force: true })
fs.mkdirSync(path.join(publicData, 'gacha'), { recursive: true })
fs.mkdirSync(path.join(publicData, 'collab'), { recursive: true })

const rootFiles = [
  'cat.json',
  'enemy.json',
  'units_scheme.json',
  'tcat.json',
  'tenemy.json',
  'tstage.json',
  'tterm.json',
  'tcombo.json',
  'titem.json',
  'tmedal.json',
  'combos.json',
  'combos_scheme.json',
  'gachas.json',
  'collabs.json',
  'map.json',
  'stage.json',
  'stage_scheme.json',
  'rewards.json',
]
for (const f of rootFiles) {
  copyJson(path.join(outDir, f), path.join(publicData, f))
}

for (const sub of ['gacha', 'collab']) {
  const dir = path.join(outDir, sub)
  for (const name of fs.readdirSync(dir)) {
    if (name.endsWith('.json')) {
      copyJson(path.join(dir, name), path.join(publicData, sub, name))
    }
  }
}

// The gacha index exported by the legacy site omits history; attach it so the
// list page can show the same countdown as each detail page without fetching
// every detail JSON upfront.
{
  const indexPath = path.join(publicData, 'gachas.json')
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'))
  let enriched = 0
  for (const gacha of index.gachas ?? []) {
    const detailPath = path.join(publicData, 'gacha', `${gacha.slug}.json`)
    if (!fs.existsSync(detailPath)) continue
    const detail = JSON.parse(fs.readFileSync(detailPath, 'utf8'))
    if (Array.isArray(detail.pool?.history) && detail.pool.history.length > 0) {
      gacha.history = detail.pool.history
      enriched++
    }
  }
  fs.writeFileSync(indexPath, JSON.stringify(index), 'utf8')
  log(`attached history to ${enriched} gacha index entries`)
}

// 2b. Rewrite third-party artwork URLs (imgur / meee / bahamut) to the local
// WebP mirror so slow or blocked external hosts can never leave images blank.
{
  const manifestPath = path.join(webDir, 'src', 'data', 'externalImages.json')
  let imageMap = {}
  if (fs.existsSync(manifestPath)) {
    imageMap = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  } else {
    log('[WARN] src/data/externalImages.json is missing; external images will not be mirrored')
  }
  const missing = new Set()
  let replaced = 0
  const isExternalImage = value =>
    typeof value === 'string' &&
    /^https?:\/\//.test(value) &&
    /\.(png|jpe?g|gif|webp)(\?|#|$)/i.test(value)
  const rewriteUrls = node => {
    if (Array.isArray(node)) return node.map(rewriteUrls)
    if (node && typeof node === 'object') {
      for (const key of Object.keys(node)) node[key] = rewriteUrls(node[key])
      return node
    }
    if (!isExternalImage(node)) return node
    const local = imageMap[node]
    if (local) {
      replaced++
      return local
    }
    missing.add(node)
    return node
  }
  const targets = [
    path.join(publicData, 'gachas.json'),
    path.join(publicData, 'collabs.json'),
    ...fs.readdirSync(path.join(publicData, 'gacha')).filter(n => n.endsWith('.json')).map(n => path.join(publicData, 'gacha', n)),
    ...fs.readdirSync(path.join(publicData, 'collab')).filter(n => n.endsWith('.json')).map(n => path.join(publicData, 'collab', n)),
  ]
  for (const target of targets) {
    if (!fs.existsSync(target)) continue
    const data = rewriteUrls(JSON.parse(fs.readFileSync(target, 'utf8')))
    fs.writeFileSync(target, JSON.stringify(data), 'utf8')
  }
  if (replaced > 0) log(`rewrote ${replaced} external image URL(s) to /ext-img/v1 mirror`)
  if (missing.size > 0) {
    log(`[WARN] ${missing.size} external image URL(s) are not mirrored — run "npm run mirror-images":`)
    for (const url of [...missing].slice(0, 20)) log(`  ${url}`)
  }
}

// Stage category lists are compile-time choices in the legacy templates
// (stage.html / stage2.html / stage3.html). Export them for the Vue stage view.
{
  const rawStageScheme = JSON.parse(fs.readFileSync(path.join(dataDir, 'stage_scheme.json'), 'utf8'))
  const categories = rawStageScheme.categories
  fs.writeFileSync(path.join(publicData, 'stage_categories.json'), JSON.stringify(categories), 'utf8')
}

// enemy species (used by the enemy search filter list)
const species = parseTsv(fs.readFileSync(path.join(dataDir, 'enemy_species.tsv'), 'utf8')).map(row => ({
  name: row.name,
  ids: (row.id_list || '').split(',').filter(Boolean).map(Number),
}))
fs.writeFileSync(path.join(publicData, 'enemy_species.json'), JSON.stringify(species), 'utf8')

// 3. Shared domain modules (kept byte-identical with the legacy site)
fs.mkdirSync(domainOut, { recursive: true })
for (const name of ['unit.mjs', 'search.mjs']) {
  fs.copyFileSync(path.join(templateDir, 'js', name), path.join(domainOut, name))
}
fs.copyFileSync(path.join(outDir, 'zh_conv_table.mjs'), path.join(domainOut, 'zh_conv_table.mjs'))
for (const name of ['common.mjs', 'common.d.mts', 'unit.d.mts', 'search.d.mts', 'zh_conv_table.d.mts']) {
  fs.copyFileSync(path.join(webDir, 'src', 'domain', name), path.join(domainOut, name))
}

// 4. Generated code for the SPA -> src/generated/
fs.mkdirSync(srcOut, { recursive: true })

// PEG.js expression parser (UMD) wrapped as an ES module.
{
  const umd = fs.readFileSync(path.join(outDir, 'parser.js'), 'utf8')
  const wrapped =
    '// Generated from _out/parser.js (UMD) — do not edit.\n' +
    'const module = { exports: {} };\n' +
    umd +
    '\nexport default module.exports;\n'
  fs.writeFileSync(path.join(srcOut, 'parser.js'), wrapped, 'utf8')
  fs.writeFileSync(
    path.join(srcOut, 'parser.d.ts'),
    [
      'declare const pegjs: {',
      '  parse(code: string): string;',
      '  SyntaxError: new (message: string) => Error;',
      '};',
      'export default pegjs;',
      '',
    ].join('\n'),
    'utf8',
  )
}

// Options + version info
{
  const config = JSON.parse(fs.readFileSync(path.join(dataDir, 'config.json'), 'utf8'))
  fs.writeFileSync(
    path.join(srcOut, 'options.json'),
    JSON.stringify({ enemySpecies: species, versions: { taiwan: config.taiwan, japan: config.japan } }),
    'utf8',
  )
}

log('done')