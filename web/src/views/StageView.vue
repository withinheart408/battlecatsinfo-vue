<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { numStr } from '@/domain/generated/common.mjs'
import { catEnv, loadCat, type Cat, type Enemy } from '@/domain/generated/unit.mjs'
import { optImage } from '@/lib/images'
import {
  QQ,
  createEnergy,
  fixStar,
  fromV,
  mapDisplayName,
  parseCondition,
  stageDisplayName,
  stageQueryFromIds,
  type ConditionNode,
  type MapData,
  type StageData,
  type StageMode,
} from '@/lib/stage'
import {
  buildAbyssalRows,
  buildDropRows,
  buildEnemyRows,
  buildExInfo,
  buildLimitText,
  buildMaterialRows,
  buildMatHeaderText,
  buildTimeRows,
  buildWarnings,
  categoryMaps,
  categoryTitle,
  combinedStageLimit,
  formatStageTimeFor,
  secondTimeText,
  type AbyssalRow,
  type ExInfo,
  type MaterialRow,
  type RewardRow,
  type TimeRow,
  type WarningLine,
} from '@/lib/stageDetail'
import {
  FILTER_GROUPS,
  SPECIAL_FILTERS,
  buildStageSearch,
  defaultMapHref as mapHrefFromBundle,
  defaultStageHref as stageHrefFromBundle,
  rewardFilterSearch,
  runSpecialFilterSearch,
  selectionFromMapTarget,
  stageLabelFor,
  type FilterCell,
  type FilterResult,
  type SearchResultRow,
  type SpecialFilter,
} from '@/lib/stageSearch'
import { useCatalogStore } from '@/stores/catalog'
import { usePrefsStore } from '@/stores/prefs'
import { useStageStore, type StageBundle } from '@/stores/stage'
import { recommendStageCats, type StageRecommendResult } from '@/lib/stageRecommend'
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
const catList = shallowRef<Cat[]>([])
const enemyList = shallowRef<Enemy[]>([])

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
  return categoryTitle(currentCategory.value, map, stage, hasMapsList.value, false)
})

const titleJp = computed(() => {
  const map = currentMap.value
  const stage = currentStage.value
  if (!map || !stage) return ''
  return categoryTitle(currentCategory.value, map, stage, hasMapsList.value, true)
})

/* ---------------------------------------------------------------- warnings */

const warnings = computed<WarningLine[]>(() => {
  const map = currentMap.value
  const stage = currentStage.value
  const b = bundle.value
  if (!map || !stage || !b) return []
  return buildWarnings(map, stage, b, currentCategory.value)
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
  const map = new Map<number, Cat>()
  for (const c of catList.value) map.set(c.i, c)
  return map
})

const limitText = computed(() =>
  buildLimitText(
    currentMap.value,
    bundle.value,
    effectiveStar.value,
    m3.value,
    catById.value,
  ),
)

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

const dropRows = computed<RewardRow[]>(() => {
  const stage = currentStage.value
  const b = bundle.value
  return stage && b ? buildDropRows(stage, b) : []
})

const abyssalRows = computed<AbyssalRow[]>(() => {
  const stage = currentStage.value
  const b = bundle.value
  return stage && b ? buildAbyssalRows(stage, b) : []
})

const materialRows = computed<MaterialRow[]>(() => {
  const map = currentMap.value
  const stage = currentStage.value
  const b = bundle.value
  return map && stage && b ? buildMaterialRows(map, stage, b) : []
})

const matHeaderText = computed(() =>
  buildMatHeaderText(currentMap.value, currentStage.value, effectiveStar.value),
)

const timeRows = computed<TimeRow[]>(() => {
  const stage = currentStage.value
  const b = bundle.value
  return stage && b ? buildTimeRows(stage, b) : []
})

/* ---------------------------------------------------------------- EX stages */

const exInfo = computed<ExInfo | null>(() =>
  bundle.value ? buildExInfo(currentStage.value, bundle.value) : null,
)

/* ---------------------------------------------------------------- enemies */

const enemyRows = computed(() => {
  const stage = currentStage.value
  const b = bundle.value
  if (!stage || !b) return []
  return buildEnemyRows(stage, b, m1.value, stageCrownMult.value)
})

/* ---------------------------------------------------------------- recommendations */

const enemyById = computed(() => {
  const map = new Map<number, Enemy>()
  for (const enemy of enemyList.value) map.set(enemy.id as number, enemy)
  return map
})

const stageLimit = computed(() =>
  currentMap.value && bundle.value
    ? combinedStageLimit(currentMap.value, bundle.value, effectiveStar.value, m3.value)
    : null,
)

const recommendResult = computed<StageRecommendResult | null>(() => {
  const stage = currentStage.value
  if (!stage || !enemyRows.value.length || !enemyById.value.size) return null
  return recommendStageCats({
    cats: catList.value,
    enemies: enemyById.value,
    stageEnemies: enemyRows.value.map(row => ({
      enemyId: row.enemyId,
      count: row.count,
      boss: Boolean(row.bossSuffix),
      shockwave: row.bossSuffix.includes('魔王、震波'),
    })),
    limit: stageLimit.value,
    maxResults: 12,
  })
})

const recommendations = computed(() => recommendResult.value?.items ?? [])
const recommendProfile = computed(() => recommendResult.value?.profile ?? null)

function scrollToRecommendations() {
  document.getElementById('stage-recommend')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const stageTimeFormatter = computed(() => formatStageTimeFor(stageFrames.value))

function formatTime(raw: string | undefined): string {
  return stageTimeFormatter.value(raw)
}

function enemyHref(row: { enemyId: number; stageMult: number; stageAtkMult: number; noStageMag: boolean }) {
  const base = `/enemy?id=${row.enemyId}&mag=${row.stageMult}&atkMag=${row.stageAtkMult}`
  return row.noStageMag ? base : `${base}&stageMag=${stageCrownMult.value}`
}

function secondTime(row: { second: string; secondEnd: string }): string {
  return secondTimeText(row, formatTime)
}

/* ---------------------------------------------------------------- search */

function resolveQueryPath(): string {
  if (props.mode === 'official') return '/stage/official'
  if (props.mode === 'custom') return '/stage/custom'
  return '/stage'
}

function defaultStageHref(stageId: number): string {
  return stageHrefFromBundle(bundle.value, stageId)
}

function defaultMapHref(mapId: number): string {
  return mapHrefFromBundle(bundle.value, mapId)
}

function stageLabel(stageId: number): string {
  return stageLabelFor(bundle.value, stageId)
}

function buildSearch(q: string): SearchResultRow[] {
  return buildStageSearch(bundle.value, q)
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

function runFilterResult(res: FilterResult) {
  filterOpen.value = false
  filterResult.value = res
  panelMode.value = 'filter'
}

function runSpecialFilter(s: SpecialFilter) {
  const b = bundle.value
  if (b) runFilterResult(runSpecialFilterSearch(b, s))
}

function runRewardFilter(v: number) {
  const b = bundle.value
  if (b) runFilterResult(rewardFilterSearch(b, v))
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
  const sel = selectionFromMapTarget(b, props.mode, mapId, null)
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
  const sel = selectionFromMapTarget(b, props.mode, mapId, stageIdx)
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
    const [b, cats, enemies] = await Promise.all([
      stageStore.ensureLoaded(),
      catalog.ensureCats(),
      catalog.ensureEnemies(),
    ])
    bundle.value = b
    catList.value = cats ?? []
    enemyList.value = enemies ?? []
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

          <div v-if="recommendations.length" class="stage-quick-links">
            <NButton size="tiny" secondary type="primary" @click="scrollToRecommendations">
              推薦出戰貓咪 ↓
            </NButton>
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
                      :href="`/unit?id=${row.cid}`"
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
                      :href="`/unit?id=${row.cid}`"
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
                      :href="`/unit?id=${row.cid}`"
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

        <section v-if="recommendations.length" id="stage-recommend" class="panel panel-pad stage-recommend">
          <div class="recommend-head">
            <div>
              <h2 class="section-title">推薦出戰貓咪</h2>
              <p class="muted recommend-sub">依本關敵人屬性、能力、射程與滿級 DPS 自動排名（DPS 低於 3,000 不列入，專門控場貓除外），僅供參考。</p>
            </div>
            <span class="recommend-count">前 {{ recommendations.length }} 名</span>
          </div>

          <div v-if="recommendProfile && (recommendProfile.traits.length || recommendProfile.effects.length)" class="recommend-profile">
            <div v-if="recommendProfile.traits.length" class="recommend-profile-row">
              <span class="recommend-profile-label">敵人構成</span>
              <span
                v-for="t in recommendProfile.traits.slice(0, 6)"
                :key="t.bit"
                class="profile-chip"
                :title="`${t.name} ×${t.count}`"
              >{{ t.shortName }}<template v-if="t.count > 1"> ×{{ t.count }}</template></span>
            </div>
            <div v-if="recommendProfile.effects.length" class="recommend-profile-row">
              <span class="recommend-profile-label">本關特性</span>
              <span v-for="effect in recommendProfile.effects" :key="effect" class="profile-chip profile-chip-warn">
                {{ effect }}
              </span>
            </div>
          </div>

          <ol class="recommend-grid">
            <li v-for="(rec, idx) in recommendations" :key="rec.catId" class="recommend-card">
              <a
                :href="`/unit?id=${rec.catId}&form=${rec.formIndex + 1}`"
                class="recommend-link"
                target="_blank"
                rel="noopener"
              >
                <span class="recommend-rank">{{ idx + 1 }}</span>
                <img
                  :src="optImage(rec.icon, 160)"
                  class="recommend-icon"
                  width="72"
                  height="55"
                  loading="lazy"
                  :alt="rec.name"
                />
                <div class="recommend-body">
                  <div class="recommend-title-row">
                    <span class="recommend-name">{{ rec.name }}</span>
                    <span class="recommend-score" :title="`契合度 ${rec.score}（最高 100）`">契合度 {{ rec.score }}</span>
                  </div>
                  <div class="recommend-meta">
                    #{{ rec.catId }} · Lv.{{ rec.level }} · DPS {{ numStr(rec.stats.dps) }} · 射程 {{ rec.stats.range }} · 價格 {{ numStr(rec.stats.price) }}
                  </div>
                  <div class="recommend-reasons">
                    <span v-for="reason in rec.reasons" :key="reason" class="reason-chip">{{ reason }}</span>
                  </div>
                </div>
              </a>
            </li>
          </ol>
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
                      <a :href="`/unit?id=${u.id}`" target="_blank" rel="noopener">
                        <img :src="optImage(u.icon)" class="fixedln-img" alt="" loading="lazy" />
                      </a>
                    </td>
                    <td>
                      <a :href="`/unit?id=${u.id}`" target="_blank" rel="noopener">{{ u.name }}</a>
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

.stage-quick-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stage-recommend {
  display: flex;
  flex-direction: column;
  gap: 12px;
  scroll-margin-top: 72px;
}

.recommend-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.recommend-head .section-title {
  margin: 0;
  font-size: 1.05rem;
}

.recommend-sub {
  margin: 4px 0 0;
  font-size: 0.8rem;
  line-height: 1.45;
}

.recommend-count {
  flex-shrink: 0;
  font-size: 0.75rem;
  color: var(--text-dim);
  white-space: nowrap;
}

.recommend-profile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--surface-2);
}

.recommend-profile-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 6px;
  font-size: 0.75rem;
}

.recommend-profile-label {
  color: var(--text-dim);
  margin-right: 2px;
  white-space: nowrap;
}

.profile-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  line-height: 1.5;
  white-space: nowrap;
}

.profile-chip-warn {
  border-color: rgba(217, 119, 6, 0.35);
  color: #b45309;
}

.recommend-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.recommend-card {
  min-width: 0;
}

.recommend-link {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  height: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: inherit;
  text-decoration: none;
  transition: border-color 0.15s, background 0.15s;
}

.recommend-link:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.recommend-rank {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-dim);
  font-size: 0.7rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.recommend-card:first-child .recommend-rank {
  background: var(--accent);
  color: var(--accent-contrast);
}

.recommend-icon {
  flex-shrink: 0;
  width: 72px;
  height: 55px;
  object-fit: contain;
  border-radius: 6px;
  background: var(--bg-soft);
}

.recommend-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.recommend-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}

.recommend-name {
  font-weight: 600;
  font-size: 0.86rem;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.recommend-score {
  flex-shrink: 0;
  font-size: 0.7rem;
  color: var(--accent-strong);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.recommend-meta {
  font-size: 0.68rem;
  color: var(--text-dim);
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}

.recommend-reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 4px;
  margin-top: 1px;
}

.reason-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--surface-2);
  color: var(--text);
  font-size: 0.66rem;
  line-height: 1.5;
  white-space: nowrap;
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

  .recommend-grid {
    grid-template-columns: 1fr;
  }
}
</style>