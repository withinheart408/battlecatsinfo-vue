<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { numStr } from '@/domain/generated/common.mjs'
import { TextSearcher } from '@/domain/generated/search.mjs'
import { catEnv, loadCat } from '@/domain/generated/unit.mjs'
import { legacyUrl } from '@/lib/legacy'
import { optImage } from '@/lib/images'
import {
  QQ,
  StageLimit,
  createEnergy,
  fixStar,
  formatStageTime,
  fromV,
  getDropData,
  getRarityString,
  mapDisplayName,
  mapNameOf,
  parseCondition,
  parseEnemyLines,
  parseExStage,
  rewardIdForIcon,
  stageDisplayName,
  stageNameOf,
  stageQueryFromIds,
  type ConditionNode,
  type MapData,
  type Reward,
  type StageData,
  type StageMode,
} from '@/lib/stage'
import { useCatalogStore } from '@/stores/catalog'
import { usePrefsStore } from '@/stores/prefs'
import { useStageStore, type StageBundle } from '@/stores/stage'
import { NAlert, NButton, NInput, NModal, NSelect, NSpin, NTag } from '@/ui'

const props = withDefaults(defineProps<{ mode?: StageMode }>(), { mode: 'default' })

const route = useRoute()
const router = useRouter()
const catalog = useCatalogStore()
const prefs = usePrefsStore()
const stageStore = useStageStore()

const loading = ref(true)
const loadError = ref('')
const bundle = shallowRef<StageBundle | null>(null)
const catList = shallowRef<any[]>([])

const m1 = ref(0)
const m2 = ref(0)
const m3 = ref(0)
const star = ref(1)

const panelMode = ref<'stage' | 'search' | 'filter'>('stage')
const searchInput = ref('')
const searchTerm = ref('')
const searchResults = shallowRef<SearchResultRow[]>([])

const filterOpen = ref(false)
const filterResult = shallowRef<FilterResult | null>(null)

const boundaryMsg = ref('')
let boundaryTimer: ReturnType<typeof setTimeout> | undefined

const tipsOpen = ref(false)
const fixedOpen = ref(false)
const fixedLoading = ref(false)
const fixedError = ref('')
const fixedData = shallowRef<FixedLineupView | null>(null)

const subtitle = computed(() => {
  if (props.mode === 'official') return '依官方章節分類檢視關卡敵人、掉落與獎勵。'
  if (props.mode === 'custom') return '依自訂分類檢視關卡敵人、掉落與獎勵。'
  return '查詢關卡敵人、掉落獎勵、出現條件與出擊限制。'
})

const stageFrames = computed(() => {
  void prefs.version
  return prefs.stagef !== 's'
})

const schemes = computed(() => bundle.value?.schemes ?? null)

function categoryMaps(catIndex: number, b: StageBundle, mode: StageMode): MapData[] {
  const cat = b.categories[mode]?.[catIndex]
  if (!cat) return []
  if (cat.maps) return cat.maps.map(id => b.mapById.get(id)).filter((m): m is MapData => !!m)
  const group = cat.group ?? catIndex
  return b.mapsByGroup.get(group) ?? []
}

const categoryOptions = computed(() => {
  const b = bundle.value
  if (!b) return []
  return (b.categories[props.mode] ?? []).map((c, i) => ({ label: c.name || `#${i}`, value: i }))
})

const currentCategory = computed(() => bundle.value?.categories[props.mode]?.[m1.value] ?? null)
const hasMapsList = computed(() => !!currentCategory.value?.maps)

const mapSelectOptions = computed<MapData[]>(() => {
  const b = bundle.value
  if (!b) return []
  return categoryMaps(m1.value, b, props.mode)
})

const mapOptions = computed(() =>
  mapSelectOptions.value.map((map, idx) => ({
    label: mapDisplayName(map, idx, m1.value, hasMapsList.value, prefs.stagel),
    value: idx,
  })),
)

const currentMap = computed<MapData | null>(() => mapSelectOptions.value[m2.value] ?? null)

const stageSelectOptions = computed<StageData[]>(() => {
  const b = bundle.value
  if (!b || !currentMap.value) return []
  return b.stagesByMap.get(currentMap.value.id) ?? []
})

const stageOptions = computed(() =>
  stageSelectOptions.value.map((stage, idx) => ({
    label: stageDisplayName(stage, prefs.stagel),
    value: idx,
  })),
)

const currentStage = computed<StageData | null>(() => stageSelectOptions.value[m3.value] ?? null)

const mults = computed<number[]>(() => currentMap.value?.stars ?? [])
const effectiveStar = computed(() => fixStar(star.value))

function clampStarForMap(map: MapData | null | undefined) {
  const arr = map?.stars ?? []
  if (arr.length) star.value = Math.min(Math.max(1, fixStar(star.value)), arr.length)
  else star.value = fixStar(star.value)
}

const stageCrownMult = computed(() => {
  const arr = mults.value
  return arr.length ? arr[Math.min(arr.length, effectiveStar.value) - 1] ?? 100 : 100
})

const titleTw = computed(() => {
  const map = currentMap.value
  const stage = currentStage.value
  if (!map || !stage) return ''
  if (hasMapsList.value) return [map.name || QQ, stage.name || QQ].join(' - ')
  return [currentCategory.value?.name || QQ, map.name || QQ, stage.name || QQ].join(' - ')
})

const titleJp = computed(() => {
  const map = currentMap.value
  const stage = currentStage.value
  if (!map || !stage) return ''
  if (hasMapsList.value) return [map.nameJp || QQ, stage.nameJp || QQ].join(' - ')
  return [currentCategory.value?.name_jp || QQ, map.nameJp || QQ, stage.nameJp || QQ].join(' - ')
})

/* ---------------------------------------------------------------- warnings */

interface WarningLine {
  cls: string
  text: string
  abbr?: string
}

const warnings = computed<WarningLine[]>(() => {
  const map = currentMap.value
  const stage = currentStage.value
  const b = bundle.value
  if (!map || !stage || !b) return []
  const flags2 = map.flags ?? 0
  const flags3 = stage.flags ?? 0
  const out: WarningLine[] = []
  if (flags2 & 32) out.push({ cls: 'I', text: '※此道場可以透過擊敗敵人來獲得金錢' })
  if (flags2 & 16) {
    out.push({
      cls: 'w',
      text: '此地圖已不再使用',
      abbr: '此資訊僅適用於日文版，海外版可能仍在使用此地圖',
    })
  }
  if (flags2 & 4) out.push({ cls: 'abyssal', text: '開放深淵關卡' })
  if (map.resetMode) {
    const text = b.schemes.resetModes[map.resetMode - 1]
    if (text) out.push({ cls: 'I', text })
  }
  if (map.wait) out.push({ cls: 'W', text: `成功挑戰冷卻時長：${map.wait}` })
  if (map.costmulti) out.push({ cls: 'I', text: `召喚金額倍率：${map.costmulti}` })
  if (flags2 & 1) out.push({ cls: 'I', text: '全破後隱藏' })
  if (currentCategory.value?.forbid_gold_cpu || flags2 & 2) {
    out.push({ cls: 'W', text: '※掃蕩不可※' })
  }
  if (flags2 & 8) out.push({ cls: 'I', text: '通關後可觀看廣告獲得2倍XP' })
  if (flags3 & 1) out.push({ cls: 'w', text: '※接關不可※' })
  if (flags3 & 2) out.push({ cls: 'w', text: '※速攻不可（城堡盾）※' })
  if (map.specialCond) {
    out.push({ cls: 'w', text: map.specialCond })
    if (map.invalidCombos) out.push({ cls: 'W', text: map.invalidCombos })
  }
  return out
})

const fixedLineup = computed(() => {
  const stage = currentStage.value
  if (!stage || !schemes.value) return null
  return schemes.value.fixedLineup[String(stage.id)] ?? null
})

const tipsParts = computed<string[]>(() => {
  const stage = currentStage.value
  if (!stage || !schemes.value) return []
  return schemes.value.stageTips[String(stage.id)] ?? []
})

const hasFixedLineup = computed(
  () => !!(currentStage.value && (currentStage.value.flags ?? 0) & 4 && fixedLineup.value),
)
const hasTips = computed(
  () => !!(currentStage.value && (currentStage.value.flags ?? 0) & 16 && tipsParts.value.length),
)

const showWarnings = computed(() => {
  const map = currentMap.value
  const stage = currentStage.value
  if (!map || !stage) return false
  return !!(
    stage.flags ||
    map.resetMode ||
    currentCategory.value?.forbid_gold_cpu ||
    map.wait ||
    map.flags ||
    map.specialCond ||
    map.costmulti
  )
})

/* ---------------------------------------------------------------- limits */

const catById = computed(() => {
  const map = new Map<number, any>()
  for (const c of catList.value) map.set(c.i, c)
  return map
})

function formatGroup(ids: number[]): string {
  const cats = catById.value
  const names = ids.map(id => {
    const cat = cats.get(id)
    const f = cat?.forms?.[0]
    return f ? f.name || f.jp_name || '?' : `#${id}`
  })
  return names.join('、')
}

const limitText = computed(() => {
  const map = currentMap.value
  const b = bundle.value
  const s = schemes.value
  if (!map?.limit || !b || !s) return ''
  const theStar = effectiveStar.value - 1
  const lim = new StageLimit()
  for (const x of map.limit) {
    const l = new StageLimit(x, s.lmGrp)
    if ((l.star === -1 || l.star === theStar) && (l.sid === -1 || l.sid === m3.value)) {
      lim.combine(l)
    }
  }
  const parts: string[] = []
  if (lim.rare) parts.push('稀有度：' + getRarityString(b.rarities, lim.rare))
  if (lim.num) parts.push('最多可出戰角色數量：' + lim.num)
  if (lim.max && lim.min) parts.push(`生產成本${lim.min}元與${lim.max}元之間`)
  else if (lim.max) parts.push(`生產成本${lim.max}元以下`)
  else if (lim.min) parts.push(`生產成本${lim.min}元以上`)
  if (lim.line) parts.push('出陣列表：僅限第1頁')
  if (lim.group && lim.group[1].length) {
    if (lim.group[0] === 2) parts.push('無法出擊的角色：' + formatGroup(lim.group[1]))
    else parts.push('指定角色：' + formatGroup(lim.group[1]))
  }
  return parts.join('，')
})

/* ---------------------------------------------------------------- basic info */

const energyText = computed(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage || !b) return ''
  if (m1.value === 10 && !hasMapsList.value) {
    const energy = stage.energy
    return `喵力達${String.fromCharCode(65 + energy / 1000)} × ${energy % 1e3}`
  }
  return createEnergy(stage.energy, b.rewards)
})

const hpText = computed(() => {
  const stage = currentStage.value
  if (!stage) return ''
  const flags3 = stage.flags ?? 0
  if (flags3 & 8) return numStr(~~((stage.hp * stageCrownMult.value) / 100))
  return numStr(stage.hp)
})

const xpText = computed(() => {
  const stage = currentStage.value
  if (!stage) return ''
  const xp = stage.xp
  if (hasMapsList.value) return numStr(~~(xp * 4.7))
  if (m1.value === 3) return String(1000 + Math.min(m3.value, 47) * 300)
  if ([0, 9, 16].includes(m1.value)) return numStr(~~(xp * 9 * 4.7))
  return numStr(~~(xp * 4.7))
})

const mapCondNode = computed<ConditionNode | null>(() => {
  const map = currentMap.value
  const s = schemes.value
  if (!map?.mapCond || !s) return null
  return parseCondition(map.mapCond, s.conditions)
})

const stageCondNode = computed<ConditionNode | null>(() => {
  const map = currentMap.value
  const s = schemes.value
  if (!map?.stageCond || !s) return null
  return parseCondition(map.stageCond, s.conditions)
})

const mapCondLinks = computed(() => condLinks(mapCondNode.value))
const stageCondLinks = computed(() => condLinks(stageCondNode.value))

interface CondLink {
  mapId: number
  prefix: string
  op: string
  suffix: string
  stageIdx?: number
}

function condLinks(node: ConditionNode | null): CondLink[] {
  if (!node) return []
  if (node.kind === 'map') {
    return [{
      mapId: node.mapId,
      prefix: node.prefix,
      op: '',
      suffix: node.suffix ?? '',
      stageIdx: node.linkStageIndex,
    }]
  }
  if (node.kind === 'list') {
    return node.parts.map(p => ({ mapId: p.mapId, prefix: p.prefix, op: p.op ?? '', suffix: '' }))
  }
  return []
}

function condLinkHref(link: CondLink): string {
  if (link.stageIdx !== undefined) return defaultStageHref(link.mapId * 1000 + link.stageIdx)
  return defaultMapHref(link.mapId)
}

function openCondLink(link: CondLink) {
  if (link.stageIdx !== undefined) openStageById(link.mapId * 1000 + link.stageIdx)
  else openMapById(link.mapId)
}

function condMapName(mapId: number): string {
  const map = bundle.value?.mapById.get(mapId)
  return map ? map.name || map.nameJp || QQ : `#${mapId}`
}

/* ---------------------------------------------------------------- rewards */

interface RewardRow {
  key: number
  name: string
  icon: string
  cid?: number
  chance: string
  limit: string
}

const dropRows = computed<RewardRow[]>(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage?.drop || !b) return []
  const chances = getDropData(stage.drop, stage)
  const rows: RewardRow[] = []
  for (let i = 0; i < stage.drop.length; i++) {
    if (!chances[i]) continue
    const v = stage.drop[i]!
    const rw: Reward | undefined = b.rewards[String(v[1])]
    if (!rw) continue
    const chance =
      numStr(chances[i]) +
      '%' +
      (i === 0 && v[0] !== 100 && stage.rand !== -4 ? ' （寶雷）' : '')
    const lim =
      stage.rand === -3 ||
      (!i && (stage.rand === 1 || stage.rand === 2 || (v[1] >= 1e3 && v[1] < 3e4)))
        ? '一次'
        : '無'
    rows.push({
      key: i,
      name: rw.cid !== undefined ? rw.name || `#${rw.id}` : `${rw.name} ×${numStr(v[2])}`,
      icon: rw.icon,
      cid: rw.cid,
      chance,
      limit: lim,
    })
  }
  return rows
})

interface AbyssalRow {
  key: number
  name: string
  icon: string
  cid?: number
  count: string
}

const abyssalRows = computed<AbyssalRow[]>(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage?.abyssalRewards || !b) return []
  const rows: AbyssalRow[] = []
  stage.abyssalRewards.forEach((v, i) => {
    const rw: Reward | undefined = b.rewards[String(v[1])]
    if (!rw) return
    rows.push({
      key: i,
      name: rw.cid !== undefined ? rw.name || `#${rw.id}` : `${rw.name} ×${numStr(v[2])}`,
      icon: rw.icon,
      cid: rw.cid,
      count: `第${v[0]}次`,
    })
  })
  return rows
})

const materialRows = computed(() => {
  const map = currentMap.value
  const stage = currentStage.value
  const b = bundle.value
  if (!map?.matDrops || !stage || !b) return []
  const rows: { key: number; name: string; icon: string; chance: string }[] = []
  for (let i = 1; i < map.matDrops.length; i++) {
    const x = map.matDrops[i]
    if (!x) continue
    const rw = b.schemes.matDrops[i - 1]
    if (rw === undefined) continue
    const reward: Reward | undefined = b.rewards[String(rw)]
    rows.push({
      key: i,
      name: reward?.name ?? `#${rw}`,
      icon: `/img/r/${rw}.png`,
      chance: `${x}%`,
    })
  }
  return rows
})

const matHeaderText = computed(() => {
  const stage = currentStage.value
  const map = currentMap.value
  if (!stage || !map) return ''
  const mult = map.matMults?.[effectiveStar.value - 1]
  const n = ~~Math.round((stage.maxMat ?? 0) * (mult ?? NaN))
  return `抽選次數：${Number.isFinite(n) ? n : 0}回`
})

const timeRows = computed(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage?.time || !b) return []
  const rows: { key: number; name: string; icon: string; cid?: number; count: string; time: string }[] = []
  stage.time.forEach((v, i) => {
    const rw: Reward | undefined = b.rewards[String(v[1])]
    if (!rw) return
    rows.push({
      key: i,
      name: rw.cid !== undefined ? rw.name || `#${rw.id}` : `${rw.name} ×${numStr(v[2])}`,
      icon: rw.icon,
      cid: rw.cid,
      count: String(v[2] ?? ''),
      time: String(v[0] ?? ''),
    })
  })
  return rows
})

/* ---------------------------------------------------------------- EX stages */

const exInfo = computed(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage?.exStage || !b) return null
  const parsed = parseExStage(stage.exStage)
  if (parsed.kind === 'special') {
    const ids = (parsed.stageIds ?? []).filter(id => b.stageById.has(id))
    return { kind: 'special' as const, text: parsed.text ?? '', stageIds: ids }
  }
  if (parsed.kind === 'table') {
    return { kind: 'table' as const, rows: parsed.rows ?? [] }
  }
  return null
})

/* ---------------------------------------------------------------- enemies */

const enemyRows = computed(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage || !b) return []
  const { rows } = parseEnemyLines(stage, b.enemyNames, m1.value, stageCrownMult.value)
  return rows.map(row => ({
    ...row,
    magText: row.hpMs === row.atkMs ? row.hpMs : `HP:${row.hpMs}, ATK:${row.atkMs}`,
  }))
})

function formatTime(raw: string | undefined): string {
  if (!raw) return ''
  return formatStageTime(raw, stageFrames.value)
}

function enemyHref(row: { enemyId: number; stageMult: number; stageAtkMult: number; noStageMag: boolean }) {
  const base = `/enemy.html?id=${row.enemyId}&mag=${row.stageMult}&atkMag=${row.stageAtkMult}`
  return legacyUrl(row.noStageMag ? base : `${base}&stageMag=${stageCrownMult.value}`)
}

function secondTime(row: { second: string; secondEnd: string }): string {
  if (!row.second) return '-'
  const a = formatTime(row.second)
  if (row.secondEnd) return `${a}~${formatTime(row.secondEnd)}`
  return a
}

/* ---------------------------------------------------------------- search */

interface SearchResultRow {
  kind: 'stage' | 'map'
  id: number
  href: string
  labelHtml: string
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function fragToHtml(frag: DocumentFragment): string {
  const div = document.createElement('div')
  div.appendChild(frag)
  return div.innerHTML
}

function resolveQueryPath(): string {
  if (props.mode === 'official') return '/stage/official'
  if (props.mode === 'custom') return '/stage/custom'
  return '/stage'
}

function defaultStageHref(stageId: number): string {
  const b = bundle.value
  if (!b) return '/stage'
  const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, stageId, false)
  return `/stage?s=${s}`
}

function defaultMapHref(mapId: number): string {
  const b = bundle.value
  if (!b) return '/stage'
  const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, mapId, true)
  return `/stage?s=${s}`
}

function stageLabel(stageId: number): string {
  const stage = bundle.value?.stageById.get(stageId)
  return stage ? stageNameOf(stage) : `#${stageId}`
}

function buildSearch(q: string): SearchResultRow[] {
  const b = bundle.value
  if (!b) return []
  const searcher = new TextSearcher(q, { withDetails: true, fields: ['name', 'nameJp'] }) as any
  const groups = b.categories.default
  const out: SearchResultRow[] = []
  for (const stage of b.stages) {
    const hit = searcher.search(stage)
    if (!hit) continue
    const mapId = Math.floor(stage.id / 1000)
    const map = b.mapById.get(mapId)
    const groupIdx = Math.floor(stage.id / 1000000)
    const groupName = escapeHtml(groups[groupIdx]?.name || '')
    const mapName = escapeHtml(mapNameOf(map))
    out.push({
      kind: 'stage',
      id: stage.id,
      href: defaultStageHref(stage.id),
      labelHtml: `${groupName} - ${mapName} - ${fragToHtml(searcher.highlight(hit.value))}`,
    })
  }
  for (const map of b.maps) {
    const hit = searcher.search(map)
    if (!hit) continue
    const groupIdx = Math.floor(map.id / 1000)
    const groupName = escapeHtml(groups[groupIdx]?.name || '')
    out.push({
      kind: 'map',
      id: map.id,
      href: defaultMapHref(map.id),
      labelHtml: `${groupName} - ${fragToHtml(searcher.highlight(hit.value))}`,
    })
  }
  return out
}

function runSearch(q: string) {
  searchTerm.value = q
  searchResults.value = buildSearch(q)
  panelMode.value = 'search'
}

function submitSearch() {
  const q = searchInput.value.trim()
  if (!q) {
    panelMode.value = 'stage'
    searchResults.value = []
    return
  }
  runSearch(q)
}

function openSearchResult(r: SearchResultRow) {
  if (r.kind === 'stage') openStageById(r.id)
  else openMapById(r.id)
}

/* ---------------------------------------------------------------- filters */

interface FilterCell {
  text: string
  stageId?: number
  mapId?: number
  catIndex?: number
}

interface FilterResult {
  title: string
  columns: string[]
  rows: FilterCell[][]
}

interface SpecialFilter {
  w: number
  h: number
  title: string
  slug: string
  kind: 'mapflag' | 'costmulti' | 'stageflag' | 'enemy' | 'gold'
  arg?: number | string
}

const SPECIAL_FILTERS: SpecialFilter[] = [
  { w: 106, h: 106, title: '開放深淵關卡', slug: 'sm10', kind: 'mapflag', arg: 4 },
  { w: 128, h: 128, title: '雙倍經驗廣告', slug: 'sm11', kind: 'mapflag', arg: 8 },
  { w: 192, h: 192, title: '特殊角色價格', slug: 'sm13', kind: 'costmulti' },
  { w: 300, h: 300, title: '已棄用', slug: 'sm12', kind: 'mapflag', arg: 16 },
  { w: 90, h: 90, title: '速攻不可', slug: 'sm00', kind: 'stageflag', arg: 2 },
  { w: 80, h: 80, title: '掃蕩不可', slug: 'sm01', kind: 'gold' },
  { w: 64, h: 64, title: '惡魔塔', slug: 'sc00', kind: 'enemy', arg: 'fy' },
  { w: 64, h: 64, title: '損毀的波動塔', slug: 'sc01', kind: 'enemy', arg: '8o' },
  { w: 64, h: 64, title: '波動塔', slug: 'sc02', kind: 'enemy', arg: '8r' },
  { w: 64, h: 64, title: '詛咒塔', slug: 'sc03', kind: 'enemy', arg: 'ei' },
  { w: 64, h: 64, title: '烈波塔', slug: 'sc04', kind: 'enemy', arg: 'ek' },
]

const FILTER_GROUPS: number[][] = [
  [0, 1, 2, 3, 4, 5, 55, 56, 57],
  [22, 6, 105, 155, 156, 20, 21, 157, 29, 145],
  [50, 51, 52, 53, 54, 58],
  [30, 31, 32, 33, 34, 43, 41, 160, 164],
  [35, 36, 37, 38, 39, 40, 42, 161, 44],
  [167, 168, 169, 170, 171, 184],
  [179, 180, 181, 182, 183],
  [24, 25, 162, 260, 205, 214, 215, 216, 259, 235, 242, 221, 255, 227, 267],
  [163, 178, 198, 231],
  [85, 86, 87, 88, 89, 90, 91, 140],
]

function categoryLabel(groupIdx: number): string {
  const b = bundle.value
  return b?.categories.default[groupIdx]?.name || `#${groupIdx}`
}

function searchMapFlag(flag: number): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  for (const map of b.maps) {
    if (!((map.flags ?? 0) & flag)) continue
    const groupIdx = Math.floor(map.id / 1000)
    rows.push([
      { text: categoryLabel(groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
    ])
  }
  return { title: '地圖篩選結果', columns: ['分類', '地圖'], rows }
}

function searchCostMulti(): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  for (const map of b.maps) {
    if (!map.costmulti) continue
    const groupIdx = Math.floor(map.id / 1000)
    rows.push([
      { text: categoryLabel(groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
      { text: String(map.costmulti) },
    ])
  }
  return { title: '召喚金額倍率', columns: ['分類', '地圖', '召喚金額倍率'], rows }
}

function searchStageFlag(flag: number): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  for (const stage of b.stages) {
    if (!((stage.flags ?? 0) & flag)) continue
    const mapId = Math.floor(stage.id / 1000)
    rows.push([
      { text: mapNameOf(b.mapById.get(mapId)), mapId },
      { text: stageNameOf(stage), stageId: stage.id },
    ])
  }
  return { title: '關卡篩選結果', columns: ['地圖', '關卡'], rows }
}

function searchEnemy(prefix: string): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  for (const stage of b.stages) {
    if (!(stage.enemyLines || '').startsWith(prefix)) continue
    const mapId = Math.floor(stage.id / 1000)
    rows.push([
      { text: mapNameOf(b.mapById.get(mapId)), mapId },
      { text: stageNameOf(stage), stageId: stage.id },
    ])
  }
  return { title: '敵人出現關卡', columns: ['地圖', '關卡'], rows }
}

function searchGold(): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  const groups = b.categories.default
  groups.forEach((cat, i) => {
    if (cat.forbid_gold_cpu) {
      rows.push([
        { text: cat.name || `#${i}`, catIndex: i },
        { text: '<全地圖皆不可掃蕩>' },
      ])
    }
  })
  for (const map of b.maps) {
    if (!((map.flags ?? 0) & 2)) continue
    const groupIdx = Math.floor(map.id / 1000)
    rows.push([
      { text: categoryLabel(groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
    ])
  }
  return { title: '掃蕩不可', columns: ['分類', '地圖'], rows }
}

function searchReward(r: number): FilterResult {
  const b = bundle.value!
  const rows: FilterCell[][] = []
  const rewardName = b.rewards[String(r)]?.name ?? `#${r}`
  for (const stage of b.stages) {
    const drop = stage.drop
    if (!drop) continue
    for (const entry of drop) {
      if (entry[1] !== r) continue
      const mapId = Math.floor(stage.id / 1000)
      rows.push([
        { text: mapNameOf(b.mapById.get(mapId)) },
        { text: stageNameOf(stage), stageId: stage.id },
        { text: createEnergy(stage.energy, b.rewards) },
        { text: `${rewardName} ×${entry[2]}` },
      ])
      break
    }
  }
  return { title: `掉落：${rewardName}`, columns: ['地圖', '關卡', '統率力', '掉落'], rows }
}

function runFilterResult(res: FilterResult) {
  filterOpen.value = false
  filterResult.value = res
  panelMode.value = 'filter'
}

function runSpecialFilter(s: SpecialFilter) {
  if (s.kind === 'mapflag') runFilterResult(searchMapFlag(Number(s.arg)))
  else if (s.kind === 'costmulti') runFilterResult(searchCostMulti())
  else if (s.kind === 'stageflag') runFilterResult(searchStageFlag(Number(s.arg)))
  else if (s.kind === 'enemy') runFilterResult(searchEnemy(String(s.arg)))
  else runFilterResult(searchGold())
}

function runRewardFilter(v: number) {
  const b = bundle.value
  if (!b) return
  const id = rewardIdForIcon(`/img/r/${v}.png`, b.rewards, v)
  runFilterResult(searchReward(id))
}

function toggleFilter() {
  if (panelMode.value === 'filter') {
    backToStage()
    return
  }
  filterOpen.value = !filterOpen.value
}

function backToStage() {
  filterOpen.value = false
  filterResult.value = null
  panelMode.value = 'stage'
}

function cellHref(cell: FilterCell): string {
  if (cell.stageId !== undefined) return defaultStageHref(cell.stageId)
  if (cell.mapId !== undefined) return defaultMapHref(cell.mapId)
  if (cell.catIndex !== undefined) return `/stage?s=${cell.catIndex}`
  return '#'
}

function onFilterCellClick(cell: FilterCell) {
  if (cell.stageId !== undefined) openStageById(cell.stageId)
  else if (cell.mapId !== undefined) openMapById(cell.mapId)
  else if (cell.catIndex !== undefined) {
    selectCategory(cell.catIndex)
    panelMode.value = 'stage'
  }
}

/* ---------------------------------------------------------------- selection & url */

function selectionFromMapTarget(
  mapId: number,
  stageIdx: number | null,
): { m1: number; m2: number; m3: number } | null {
  const b = bundle.value
  if (!b) return null
  const cats = b.categories[props.mode] ?? []
  for (let i = 0; i < cats.length; i++) {
    const maps = categoryMaps(i, b, props.mode)
    const j = maps.findIndex(m => m.id === mapId)
    if (j < 0) continue
    const stages = b.stagesByMap.get(mapId) ?? []
    let k = 0
    if (stageIdx !== null) {
      const targetId = mapId * 1000 + stageIdx
      k = stages.findIndex(s => s.id === targetId || s.id % 1000 === stageIdx)
      if (k < 0) continue
    }
    return { m1: i, m2: j, m3: k }
  }
  return null
}

function applySelection(sel: { m1: number; m2: number; m3: number }) {
  m1.value = sel.m1
  m2.value = sel.m2
  m3.value = sel.m3
  clampStarForMap(currentMap.value)
}

function syncUrl(push: boolean) {
  const query: Record<string, string> = { s: `${m1.value}-${m2.value}-${m3.value}` }
  if (effectiveStar.value !== 1) query.star = String(effectiveStar.value)
  const path = resolveQueryPath()
  const cur = router.currentRoute.value
  if (cur.path === path && cur.query.s === query.s && (cur.query.star ?? '1') === (query.star ?? '1')) {
    return
  }
  if (push) void router.push({ path, query })
  else void router.replace({ path, query })
}

function parseQuerySelection(q: Record<string, unknown>) {
  const b = bundle.value
  if (!b) return
  const cats = b.categories[props.mode] ?? b.categories.default
  let idx = [0, 0, 0]
  if (typeof q.s === 'string' && q.s) {
    idx = q.s.split('-').map(x => parseInt(x, 10) || 0)
  } else if (typeof q.v === 'string' && q.v) {
    idx = q.v.split('-').map(x => parseInt(x, 10) || 0)
    idx[0] = fromV(idx[0] ?? 0)
  }
  const i1 = Math.min(Math.max(idx[0] || 0, 0), Math.max(0, cats.length - 1))
  m1.value = i1
  const maps = categoryMaps(i1, b, props.mode)
  const i2 = Math.min(Math.max(idx[1] || 0, 0), Math.max(0, maps.length - 1))
  m2.value = i2
  const map = maps[i2]
  const stages = map ? b.stagesByMap.get(map.id) ?? [] : []
  const i3 = Math.min(Math.max(idx[2] || 0, 0), Math.max(0, stages.length - 1))
  m3.value = i3
  star.value = fixStar(q.star)
  clampStarForMap(currentMap.value)
}

function applyRouteQuery(q: Record<string, unknown>, initial: boolean) {
  if (!bundle.value) return
  if (props.mode === 'default' && typeof q.q === 'string' && q.q) {
    searchInput.value = q.q
    parseQuerySelection({})
    runSearch(q.q)
    return
  }
  if (typeof q.s === 'string' || typeof q.v === 'string') {
    parseQuerySelection(q)
    if (!initial && panelMode.value === 'search') panelMode.value = 'stage'
    if (!initial && panelMode.value === 'filter') panelMode.value = 'stage'
  } else if (initial) {
    parseQuerySelection(q)
  }
}

function selectCategory(catIndex: number) {
  const b = bundle.value
  if (!b) return
  const cats = b.categories[props.mode] ?? []
  const i1 = Math.min(Math.max(catIndex, 0), Math.max(0, cats.length - 1))
  m1.value = i1
  m2.value = 0
  m3.value = 0
  clampStarForMap(currentMap.value)
  panelMode.value = 'stage'
  syncUrl(true)
}

function onM1Select(v: number | null) {
  if (v == null) return
  selectCategory(v)
}

function onM2Select(v: number | null) {
  if (v == null) return
  m2.value = v
  m3.value = 0
  clampStarForMap(currentMap.value)
  panelMode.value = 'stage'
  syncUrl(true)
}

function onM3Select(v: number | null) {
  if (v == null) return
  m3.value = v
  clampStarForMap(currentMap.value)
  panelMode.value = 'stage'
  syncUrl(true)
}

function setStar(n: number) {
  star.value = fixStar(n)
  syncUrl(true)
}

function openMapById(mapId: number) {
  const b = bundle.value
  if (!b) return
  const sel = selectionFromMapTarget(mapId, null)
  if (sel) {
    applySelection(sel)
  } else {
    const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, mapId, true)
    void router.push({ path: '/stage', query: { s } })
    return
  }
  panelMode.value = 'stage'
  filterOpen.value = false
  syncUrl(true)
}

function openStageById(stageId: number) {
  const b = bundle.value
  if (!b) return
  const mapId = Math.floor(stageId / 1000)
  const stageIdx = stageId % 1000
  const sel = selectionFromMapTarget(mapId, stageIdx)
  if (sel) {
    applySelection(sel)
  } else {
    const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, stageId, false)
    void router.push({ path: '/stage', query: { s } })
    return
  }
  panelMode.value = 'stage'
  filterOpen.value = false
  syncUrl(true)
}

function prevStage() {
  if (m3.value > 0) m3.value -= 1
  else if (m2.value > 0) {
    m2.value -= 1
    m3.value = 0
  } else {
    showBoundary('沒有上一關了！')
    return
  }
  panelMode.value = 'stage'
  clampStarForMap(currentMap.value)
  syncUrl(true)
}

function nextStage() {
  const stageCount = stageSelectOptions.value.length
  const mapCount = mapSelectOptions.value.length
  if (m3.value < stageCount - 1) m3.value += 1
  else if (m2.value < mapCount - 1) {
    m2.value += 1
    m3.value = 0
  } else {
    showBoundary('沒有下一關了！')
    return
  }
  panelMode.value = 'stage'
  clampStarForMap(currentMap.value)
  syncUrl(true)
}

function showBoundary(msg: string) {
  boundaryMsg.value = msg
  if (boundaryTimer) clearTimeout(boundaryTimer)
  boundaryTimer = setTimeout(() => {
    boundaryMsg.value = ''
  }, 2200)
}

/* ---------------------------------------------------------------- fixed lineup modal */

interface FixedLineupView {
  units: { id: number; formIdx: number; name: string; icon: string; lvText: string; hp: number; atk: number }[]
  treasures: { chapter: string; pct: string }[]
  cannon: string
  tech: { i: number; name: string; lv: string }[]
}

async function openFixedLineup() {
  const lineup = fixedLineup.value
  const s = schemes.value
  if (!lineup || !s) return
  fixedOpen.value = true
  fixedLoading.value = true
  fixedError.value = ''
  fixedData.value = null
  const savedTreasures: any[] = Array.isArray(catEnv._treasures) ? catEnv._treasures.slice() : []
  try {
    if (lineup.treasure) {
      if (lineup.treasure.empty_default) catEnv.emptyTreasures()
      else catEnv.resetTreasures()
      for (const [k, v] of Object.entries(lineup.treasure.raw ?? {})) {
        catEnv.setTreasure(parseInt(k, 10), v)
      }
    } else {
      catEnv.resetTreasures()
    }
    const units: FixedLineupView['units'] = []
    for (const v of lineup.units ?? []) {
      const cat = await loadCat(v[0])
      const F = cat.forms[v[1]]
      if (!F) continue
      F.baseLv = v[2]
      F.plusLv = v[3]
      units.push({
        id: v[0],
        formIdx: v[1],
        name: F.name || F.jp_name || `#${v[0]}`,
        icon: F.icon,
        lvText: v[3] ? `Lv. ${v[2]}+${v[3]}` : `Lv. ${v[2]}`,
        hp: F.hp,
        atk: F.atk,
      })
    }
    const treasures = (lineup.treasure?.chapters ?? [])
      .filter(([chapter]) => chapter !== 9)
      .map(([chapter, count]) => ({
        chapter: s.mainChapters[chapter] ?? String(chapter),
        pct: `${numStr(count / 0.48)}%`,
      }))
    const cannon = lineup.cannon
      ? `${s.cannonNames[lineup.cannon.type]} Lv. ${lineup.cannon.level}`
      : ''
    const tech = (lineup.tech ?? []).map((v, i) => ({
      i,
      name: s.techNames[i] ?? `#${i}`,
      lv: `Lv. ${v[0]}+${v[1]}`,
    }))
    fixedData.value = { units, treasures, cannon, tech }
  } catch (err) {
    fixedError.value = `固定編成載入失敗：${err instanceof Error ? err.message : String(err)}`
  } finally {
    if (Array.isArray(catEnv._treasures)) {
      catEnv._treasures.length = 0
      catEnv._treasures.push(...savedTreasures)
    }
    fixedLoading.value = false
  }
}

/* ---------------------------------------------------------------- lifecycle */

onMounted(async () => {
  try {
    const [b, cats] = await Promise.all([stageStore.ensureLoaded(), catalog.ensureCats()])
    bundle.value = b
    catList.value = cats ?? []
    applyRouteQuery(route.query as Record<string, unknown>, true)
    loading.value = false
    if (!(props.mode === 'default' && route.query.q)) syncUrl(false)
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : String(err)
    loading.value = false
  }
})

watch(
  () => route.query,
  q => {
    if (loading.value || !bundle.value) return
    applyRouteQuery(q as Record<string, unknown>, false)
  },
  { deep: true },
)

watch(
  () => props.mode,
  () => {
    if (!bundle.value) return
    panelMode.value = 'stage'
    applyRouteQuery(route.query as Record<string, unknown>, true)
    syncUrl(false)
  },
)

watch(
  () => currentMap.value?.id,
  () => {
    if (bundle.value) clampStarForMap(currentMap.value)
  },
)

watch(
  () => [currentMap.value?.name, currentMap.value?.nameJp, currentStage.value?.name, currentStage.value?.nameJp],
  () => {
    const map = currentMap.value
    const stage = currentStage.value
    if (map && stage) {
      document.title = `${map.name || map.nameJp || QQ} - ${stage.name || stage.nameJp || QQ}`
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (boundaryTimer) clearTimeout(boundaryTimer)
})
</script>

<template>
  <div class="container stage-page">
    <header class="page-head">
      <div>
        <h1>關卡資訊</h1>
        <p class="muted">{{ subtitle }}</p>
      </div>
    </header>

    <div v-if="loading" class="panel state-box">
      <NSpin size="large" />
      <span>載入關卡資料…</span>
    </div>

    <NAlert v-else-if="loadError" type="error" title="關卡資料載入失敗">{{ loadError }}</NAlert>

    <template v-else>
      <section class="panel controls stage-controls">
        <div class="stage-selectors">
          <label class="field-col">
            <span>分類</span>
            <NSelect
              :value="m1"
              :options="categoryOptions"
              filterable
              :consistent-menu-width="false"
              @update:value="onM1Select"
            />
          </label>
          <label class="field-col">
            <span>地圖</span>
            <NSelect
              :value="m2"
              :options="mapOptions"
              filterable
              :consistent-menu-width="false"
              @update:value="onM2Select"
            />
          </label>
          <label class="field-col">
            <span>關卡</span>
            <NSelect
              :value="m3"
              :options="stageOptions"
              filterable
              :consistent-menu-width="false"
              @update:value="onM3Select"
            />
          </label>
        </div>

        <form v-if="mode === 'default'" class="stage-search" @submit.prevent="submitSearch">
          <NInput
            v-model:value="searchInput"
            clearable
            placeholder="搜尋關卡或地圖名稱…"
            aria-label="搜尋關卡或地圖名稱"
          />
          <NButton attr-type="submit" type="primary" secondary>搜尋</NButton>
          <NButton quaternary circle title="進階篩選" aria-label="進階篩選" @click="toggleFilter">
            <template #icon>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" stroke-linejoin="round" />
              </svg>
            </template>
          </NButton>
        </form>

        <div class="stage-nav-row">
          <div class="btn-row">
            <NButton secondary size="small" @click="prevStage">← 上一關</NButton>
            <NButton secondary size="small" @click="nextStage">下一關 →</NButton>
          </div>
          <span v-if="boundaryMsg" class="stage-boundary" role="status">{{ boundaryMsg }}</span>
          <span class="muted stage-tip-line">切換分類、地圖或關卡會同步到網址，可直接分享連結。</span>
        </div>
      </section>

      <section v-if="panelMode === 'search'" class="panel panel-pad stage-search-results">
        <h2 class="section-title">搜尋結果：{{ searchTerm }}</h2>
        <p v-if="!searchResults.length" class="muted">找不到名稱包含「{{ searchTerm }}」的關卡</p>
        <div v-else class="search-res-list">
          <a
            v-for="r in searchResults"
            :key="r.kind + '-' + r.id"
            class="search-res-item"
            :href="r.href"
            @click.prevent="openSearchResult(r)"
          >
            <span v-html="r.labelHtml"></span>
            <NTag size="small" :bordered="false" type="info">{{ r.kind === 'stage' ? '關卡' : '地圖' }}</NTag>
          </a>
        </div>
      </section>

      <section v-else-if="panelMode === 'filter' && filterResult" class="panel stage-filter-result">
        <div class="stage-filter-result-head">
          <h2 class="section-title">{{ filterResult.title }}（{{ filterResult.rows.length }}）</h2>
          <NButton size="small" secondary @click="backToStage">返回關卡</NButton>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th v-for="c in filterResult.columns" :key="c">{{ c }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="!filterResult.rows.length">
                <td :colspan="filterResult.columns.length" class="muted">沒有符合條件的結果</td>
              </tr>
              <tr v-for="(row, ri) in filterResult.rows" :key="ri">
                <td v-for="(cell, ci) in row" :key="ci">
                  <a
                    v-if="cell.stageId != null || cell.mapId != null || cell.catIndex != null"
                    :href="cellHref(cell)"
                    @click.prevent="onFilterCellClick(cell)"
                  >{{ cell.text }}</a>
                  <span v-else>{{ cell.text }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <template v-else-if="currentMap && currentStage">
        <section class="panel stage-hero">
          <div class="stage-title-row">
            <h2 class="stage-title">{{ titleTw }}</h2>
            <span class="stage-title-jp">{{ titleJp }}</span>
          </div>

          <div v-if="mults.length" class="stage-stars" role="group" aria-label="倍率">
            <button
              v-for="(mult, i) in mults"
              :key="i"
              type="button"
              class="star-chip"
              :class="{ active: effectiveStar === i + 1 }"
              @click="setStar(i + 1)"
            >{{ i + 1 }}★: {{ mult }}%</button>
          </div>

          <div v-if="showWarnings" class="stage-warnings">
            <div v-for="(w, i) in warnings" :key="i" :class="['stage-warn', w.cls]">
              <abbr v-if="w.abbr" :title="w.abbr">{{ w.text }}</abbr>
              <template v-else>{{ w.text }}</template>
            </div>
            <div v-if="hasFixedLineup || hasTips" class="stage-warn-actions">
              <NButton v-if="hasFixedLineup" size="tiny" secondary type="primary" @click="openFixedLineup">
                查看固定編成
              </NButton>
              <NButton v-if="hasTips" size="tiny" secondary @click="tipsOpen = true">查看提示</NButton>
            </div>
          </div>

          <div v-if="limitText" class="stage-limits">
            <span class="w">※出擊限制※ </span><span class="W">{{ limitText }}</span>
          </div>
        </section>

        <section class="panel stage-info-block">
          <div class="table-wrap stage-info-wrap">
            <table class="data-table stage-info-table">
              <tbody>
                <tr>
                  <th>消費統率力</th>
                  <td>{{ energyText }}</td>
                  <th>敵方上限</th>
                  <td>{{ currentStage.max }}</td>
                  <th>難易度</th>
                  <td>{{ currentStage.diff ?? '' }}</td>
                </tr>
                <tr>
                  <th>敵城體力</th>
                  <td>{{ hpText }}</td>
                  <th>背景長度</th>
                  <td>{{ currentStage.len }}</td>
                  <th>背景</th>
                  <td>{{ currentStage.bg }}</td>
                </tr>
                <tr>
                  <th>顯示條件</th>
                  <td>
                    <template v-if="mapCondNode">
                      <template v-if="mapCondNode.kind === 'text'">{{ mapCondNode.text }}</template>
                      <template v-else>
                        <div v-for="(link, li) in mapCondLinks" :key="li">
                          <span v-if="link.op">{{ link.op }}</span>{{ link.prefix }}
                          <a :href="condLinkHref(link)" @click.prevent="openCondLink(link)">{{ condMapName(link.mapId) }}<template v-if="link.suffix">{{ link.suffix }}</template></a>
                        </div>
                      </template>
                    </template>
                    <template v-else>無限制</template>
                  </td>
                  <th>經驗值</th>
                  <td>{{ xpText }}</td>
                  <th>解放條件</th>
                  <td>
                    <template v-if="stageCondNode">
                      <template v-if="stageCondNode.kind === 'text'">{{ stageCondNode.text }}</template>
                      <template v-else>
                        <div v-for="(link, li) in stageCondLinks" :key="li">
                          <span v-if="link.op">{{ link.op }}</span>{{ link.prefix }}
                          <a :href="condLinkHref(link)" @click.prevent="openCondLink(link)">{{ condMapName(link.mapId) }}<template v-if="link.suffix">{{ link.suffix }}</template></a>
                        </div>
                      </template>
                    </template>
                    <template v-else>無限制</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div class="stage-tables">
          <section v-if="dropRows.length" class="panel table-wrap stage-table-block">
            <table class="data-table">
              <thead>
                <tr><th>過關獎勵</th><th></th><th>機率</th><th>上限</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in dropRows" :key="row.key">
                  <td>
                    <a
                      v-if="row.cid != null"
                      :href="legacyUrl('/unit.html?id=' + row.cid)"
                      target="_blank"
                      rel="noopener"
                    >{{ row.name }}</a>
                    <span v-else>{{ row.name }}</span>
                  </td>
                  <td><img :src="optImage(row.icon)" class="reward-ic" alt="" loading="lazy" /></td>
                  <td>{{ row.chance }}</td>
                  <td>{{ row.limit }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section v-if="abyssalRows.length" class="panel table-wrap stage-table-block">
            <table class="data-table">
              <thead>
                <tr><th>深淵關卡次數獎勵</th><th></th><th>成功挑戰次數</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in abyssalRows" :key="row.key">
                  <td>
                    <a
                      v-if="row.cid != null"
                      :href="legacyUrl('/unit.html?id=' + row.cid)"
                      target="_blank"
                      rel="noopener"
                    >{{ row.name }}</a>
                    <span v-else>{{ row.name }}</span>
                  </td>
                  <td><img :src="optImage(row.icon)" class="reward-ic" alt="" loading="lazy" /></td>
                  <td>{{ row.count }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section v-if="materialRows.length" class="panel table-wrap stage-table-block">
            <table class="data-table">
              <thead>
                <tr><th>掉落素材</th><th></th><th>{{ matHeaderText }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in materialRows" :key="row.key">
                  <td>{{ row.name }}</td>
                  <td><img :src="optImage(row.icon)" class="reward-ic reward-ic-sm" alt="" loading="lazy" /></td>
                  <td>{{ row.chance }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section v-if="timeRows.length" class="panel table-wrap stage-table-block">
            <table class="data-table">
              <thead>
                <tr><th>時間獎勵</th><th></th><th>數量</th><th>時間</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in timeRows" :key="row.key">
                  <td>
                    <a
                      v-if="row.cid != null"
                      :href="legacyUrl('/unit.html?id=' + row.cid)"
                      target="_blank"
                      rel="noopener"
                    >{{ row.name }}</a>
                    <span v-else>{{ row.name }}</span>
                  </td>
                  <td><img :src="optImage(row.icon)" class="reward-ic" alt="" loading="lazy" /></td>
                  <td>{{ row.count }}</td>
                  <td>{{ row.time }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        <section v-if="exInfo" class="panel panel-pad stage-ex">
          <template v-if="exInfo.kind === 'special'">
            <p class="stage-ex-text">{{ exInfo.text }}</p>
            <div v-for="id in exInfo.stageIds" :key="id" class="stage-ex-item">
              <a :href="defaultStageHref(id)" @click.prevent="openStageById(id)">{{ stageLabel(id) }}</a>
            </div>
          </template>
          <div v-else class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>EX關卡</th><th>機率</th></tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in exInfo.rows" :key="i">
                  <td>
                    <a :href="defaultStageHref(row.stageId)" @click.prevent="openStageById(row.stageId)">
                      {{ stageLabel(row.stageId) }}
                    </a>
                  </td>
                  <td>{{ row.chance }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="panel table-wrap stage-table-block stage-enemy-block">
          <table class="data-table enemy-table">
            <thead>
              <tr>
                <th>敵人</th>
                <th>圖示</th>
                <th>倍率</th>
                <th>數量</th>
                <th>城堡體力觸發</th>
                <th>初登場</th>
                <th>再登場</th>
                <th>貓咪陣亡總數</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in enemyRows" :key="i">
                <td class="enemy-name-cell">
                  {{ row.name }}<span v-if="row.bossSuffix" class="boss">{{ row.bossSuffix }}</span>
                </td>
                <td>
                  <a :href="enemyHref(row)" target="_blank" rel="noopener" :title="row.name">
                    <img :src="optImage(`/img/e/${row.enemyId}/0.png`)" width="64" height="64" loading="lazy" alt="" class="enemy-ic" />
                  </a>
                </td>
                <td>{{ row.magText }}</td>
                <td>{{ row.count }}</td>
                <td>{{ row.tower }}</td>
                <td>{{ formatTime(row.first) }}</td>
                <td>{{ secondTime(row) }}</td>
                <td>{{ row.catDeaths }}</td>
              </tr>
            </tbody>
          </table>
        </section>
      </template>
    </template>

    <div v-if="filterOpen" class="stage-filter-backdrop" @click.self="filterOpen = false">
      <div class="panel stage-filter-panel">
        <div class="stage-filter-head">
          <strong>進階篩選</strong>
          <NButton quaternary size="small" circle aria-label="關閉篩選" @click="filterOpen = false">✕</NButton>
        </div>
        <div class="filter-icon-row">
          <button
            v-for="s in SPECIAL_FILTERS"
            :key="s.slug"
            type="button"
            class="filter-icon-btn"
            :title="s.title"
            :aria-label="s.title"
            @click="runSpecialFilter(s)"
          >
            <img :src="optImage(`/img/i/o/${s.slug}.png`)" :width="Math.min(s.w, 96)" :height="Math.min(s.h, 96)" loading="lazy" alt="" />
          </button>
        </div>
        <div v-for="(group, gi) in FILTER_GROUPS" :key="gi" class="filter-icon-row">
          <button
            v-for="v in group"
            :key="v"
            type="button"
            class="filter-icon-btn filter-reward-btn"
            :title="`搜尋掉落：${bundle?.rewards[String(v)]?.name ?? v}`"
            :aria-label="`搜尋掉落：${bundle?.rewards[String(v)]?.name ?? v}`"
            @click="runRewardFilter(v)"
          >
            <img :src="optImage(`/img/r/${v}.png`)" loading="lazy" alt="" />
          </button>
        </div>
      </div>
    </div>

    <NModal
      :show="fixedOpen"
      preset="card"
      title="固定編成"
      :bordered="false"
      :style="{ width: 'min(960px, 94vw)' }"
      @update:show="fixedOpen = $event"
    >
      <div v-if="fixedLoading" class="state-box"><NSpin size="large" /><span>載入固定編成…</span></div>
      <NAlert v-else-if="fixedError" type="error">{{ fixedError }}</NAlert>
      <div v-else-if="fixedData" class="fixedln-grid">
        <div>
          <template v-if="fixedData.units.length">
            <h3>隊伍</h3>
            <div class="table-wrap">
              <table class="data-table fixedln-table">
                <thead>
                  <tr><th>圖示</th><th>名稱</th><th>等級</th><th>體力</th><th>攻擊力</th></tr>
                </thead>
                <tbody>
                  <tr v-for="u in fixedData.units" :key="u.id + '-' + u.formIdx">
                    <td>
                      <a :href="legacyUrl('/unit.html?id=' + u.id)" target="_blank" rel="noopener">
                        <img :src="optImage(u.icon)" class="fixedln-img" alt="" loading="lazy" />
                      </a>
                    </td>
                    <td>
                      <a :href="legacyUrl('/unit.html?id=' + u.id)" target="_blank" rel="noopener">{{ u.name }}</a>
                    </td>
                    <td>{{ u.lvText }}</td>
                    <td>{{ numStr(u.hp) }}</td>
                    <td>{{ numStr(u.atk) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <template v-if="fixedData.treasures.length">
            <h3>寶物</h3>
            <div class="table-wrap">
              <table class="data-table fixedln-table">
                <thead><tr><th>章節</th><th>寶物</th></tr></thead>
                <tbody>
                  <tr v-for="(t, i) in fixedData.treasures" :key="i">
                    <td>{{ t.chapter }}</td><td>{{ t.pct }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
          <template v-if="fixedData.cannon">
            <h3>貓咪砲</h3>
            <p>{{ fixedData.cannon }}</p>
          </template>
        </div>
        <div v-if="fixedData.tech.length">
          <h3>科技</h3>
          <div class="table-wrap">
            <table class="data-table fixedln-table">
              <thead><tr><th>圖示</th><th>名稱</th><th>等級</th></tr></thead>
              <tbody>
                <tr v-for="t in fixedData.tech" :key="t.i">
                  <td><img :src="optImage(`/img/i/o/tech${t.i}.png`)" class="fixedln-img" alt="" loading="lazy" /></td>
                  <td>{{ t.name }}</td>
                  <td>{{ t.lv }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </NModal>

    <NModal
      :show="tipsOpen"
      preset="card"
      title="關卡提示"
      :bordered="false"
      :style="{ width: 'min(640px, 94vw)' }"
      @update:show="tipsOpen = $event"
    >
      <div class="stage-tips-box">
        <template v-for="(part, i) in tipsParts" :key="i">
          <br v-if="part === '\n'" />
          <span v-else-if="part.startsWith('<')" class="stage-tips">{{ part.slice(part.indexOf('>') + 1) }}</span>
          <template v-else>{{ part }}</template>
        </template>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.stage-controls {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stage-selectors {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.field-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 0.85rem;
  color: var(--muted);
}

.stage-search {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stage-search > :first-child {
  flex: 1;
  min-width: 0;
}

.stage-nav-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.btn-row {
  display: flex;
  gap: 8px;
}

.stage-boundary {
  color: var(--warning, #d97706);
  font-size: 0.85rem;
}

.stage-tip-line {
  font-size: 0.8rem;
  margin-left: auto;
}

.stage-hero {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 18px;
}

.stage-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
}

.stage-title {
  margin: 0;
  font-size: 1.25rem;
}

.stage-title-jp {
  color: var(--muted);
  font-size: 0.9rem;
}

.stage-stars {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.star-chip {
  border: 1px solid var(--border, #d1d5db);
  background: transparent;
  color: inherit;
  border-radius: 999px;
  padding: 3px 12px;
  font-size: 0.85rem;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}

.star-chip.active {
  background: var(--card-accent, #2563eb);
  border-color: var(--card-accent, #2563eb);
  color: #fff;
}

.stage-warnings {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 1rem;
  line-height: 1.55;
}

.stage-warn.I {
  color: var(--accent-strong, #2563eb);
}

.stage-warn.w {
  color: #b45309;
}

.stage-warn.W {
  color: #dc2626;
}

.stage-warn.abyssal {
  color: #a855f7;
  font-weight: 600;
}

.stage-limits .w {
  color: #b45309;
}

.stage-limits .W {
  color: #dc2626;
}

.stage-warn-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 2px;
}

.stage-limits {
  font-size: 1rem;
  line-height: 1.55;
}

.stage-info-table th {
  width: 110px;
  white-space: nowrap;
  text-align: left;
  background: var(--surface-2, rgba(127, 127, 127, 0.08));
}

.stage-info-table td {
  vertical-align: top;
}

.stage-tables {
  display: grid;
  gap: 12px;
}

.stage-table-block {
  max-height: none;
}

.reward-ic {
  width: 40px;
  height: 40px;
  object-fit: contain;
  display: block;
}

.reward-ic-sm {
  width: 32px;
  height: 32px;
}

.stage-ex-text {
  margin: 0 0 8px;
}

.stage-ex-item + .stage-ex-item {
  margin-top: 4px;
}

.enemy-ic {
  width: 56px;
  height: 56px;
  object-fit: contain;
  display: block;
  margin: 0 auto;
}

.enemy-name-cell {
  min-width: 140px;
}

.boss {
  color: #dc2626;
  font-weight: 600;
}

.stage-search-results .section-title,
.stage-filter-result-head .section-title {
  margin: 0;
  font-size: 1.05rem;
}

.search-res-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 10px;
}

.search-res-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 10px;
  border-radius: 6px;
  color: inherit;
  text-decoration: none;
}

.search-res-item:hover {
  background: var(--surface-2, rgba(127, 127, 127, 0.1));
}

.search-res-item :deep(span) {
  font-weight: 600;
}

.stage-filter-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px 0;
}

.stage-filter-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.stage-filter-panel {
  max-width: min(920px, 96vw);
  max-height: 86vh;
  overflow: auto;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.stage-filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.filter-icon-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.filter-icon-btn {
  border: 1px solid var(--border, #d1d5db);
  background: transparent;
  padding: 4px;
  border-radius: 6px;
  cursor: pointer;
  line-height: 0;
  transition: border-color 0.15s, transform 0.1s;
}

.filter-icon-btn:hover {
  border-color: var(--card-accent, #2563eb);
}

.filter-icon-btn img {
  display: block;
  max-width: 72px;
  height: auto;
}

.filter-reward-btn img {
  width: 36px;
  height: 36px;
  object-fit: contain;
}

.fixedln-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 18px;
}

.fixedln-grid h3 {
  margin: 14px 0 6px;
  font-size: 1rem;
}

.fixedln-grid h3:first-child {
  margin-top: 0;
}

.fixedln-img {
  width: 72px;
  height: auto;
  display: block;
}

.fixedln-table th,
.fixedln-table td {
  padding: 6px 8px;
  font-size: 0.85rem;
  text-align: center;
}

.stage-tips-box {
  text-align: center;
  line-height: 1.8;
}

.stage-tips {
  color: #dc2626;
}

@media (max-width: 760px) {
  .stage-selectors {
    grid-template-columns: 1fr;
  }

  .stage-tip-line {
    margin-left: 0;
    width: 100%;
  }

  .fixedln-grid {
    grid-template-columns: 1fr;
  }
}
</style>