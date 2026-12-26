// Pure search / filter helpers for the stage page.
import { TextSearcher } from '@/domain/generated/search.mjs'
import type { StageBundle } from '@/stores/stage'
import {
  createEnergy,
  mapNameOf,
  rewardIdForIcon,
  stageNameOf,
  stageQueryFromIds,
  type MapData,
  type StageData,
  type StageMode,
} from '@/lib/stage'
import { categoryMaps } from '@/lib/stageDetail'

export interface SearchResultRow {
  kind: 'stage' | 'map'
  id: number
  href: string
  labelHtml: string
}

interface SearchHit {
  value: string
}

interface DetailedSearcher {
  search(item: object): SearchHit | false | null | undefined
  highlight(text: unknown): DocumentFragment
}

export function escapeHtml(s: string): string {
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

export function defaultStageHref(b: StageBundle | null | undefined, stageId: number): string {
  if (!b) return '/stage'
  const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, stageId, false)
  return `/stage?s=${s}`
}

export function defaultMapHref(b: StageBundle | null | undefined, mapId: number): string {
  if (!b) return '/stage'
  const s = stageQueryFromIds(b.categories.default, b.mapById, b.maps, mapId, true)
  return `/stage?s=${s}`
}

export function stageLabelFor(b: StageBundle | null | undefined, stageId: number): string {
  const stage = b?.stageById.get(stageId)
  return stage ? stageNameOf(stage) : `#${stageId}`
}

export function buildStageSearch(
  b: StageBundle | null | undefined,
  q: string,
): SearchResultRow[] {
  if (!b) return []
  const searcher = new TextSearcher(q, {
    withDetails: true,
    fields: ['name', 'nameJp'],
    // Simplified queries (e.g. "海贼猫") should also hit traditional stage names.
    hansCrossSearch: true,
  }) as unknown as DetailedSearcher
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
      href: defaultStageHref(b, stage.id),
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
      href: defaultMapHref(b, map.id),
      labelHtml: `${groupName} - ${fragToHtml(searcher.highlight(hit.value))}`,
    })
  }
  return out
}

export interface FilterCell {
  text: string
  stageId?: number
  mapId?: number
  catIndex?: number
}

export interface FilterResult {
  title: string
  columns: string[]
  rows: FilterCell[][]
}

export interface SpecialFilter {
  w: number
  h: number
  title: string
  slug: string
  kind: 'mapflag' | 'costmulti' | 'stageflag' | 'enemy' | 'gold'
  arg?: number | string
}

export const SPECIAL_FILTERS: SpecialFilter[] = [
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

export const FILTER_GROUPS: number[][] = [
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

function categoryLabel(b: StageBundle, groupIdx: number): string {
  return b.categories.default[groupIdx]?.name || `#${groupIdx}`
}

function searchMapFlag(b: StageBundle, flag: number): FilterResult {
  const rows: FilterCell[][] = []
  for (const map of b.maps) {
    if (!((map.flags ?? 0) & flag)) continue
    const groupIdx = Math.floor(map.id / 1000)
    rows.push([
      { text: categoryLabel(b, groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
    ])
  }
  return { title: '地圖篩選結果', columns: ['分類', '地圖'], rows }
}

function searchCostMulti(b: StageBundle): FilterResult {
  const rows: FilterCell[][] = []
  for (const map of b.maps) {
    if (!map.costmulti) continue
    const groupIdx = Math.floor(map.id / 1000)
    rows.push([
      { text: categoryLabel(b, groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
      { text: String(map.costmulti) },
    ])
  }
  return { title: '召喚金額倍率', columns: ['分類', '地圖', '召喚金額倍率'], rows }
}

function searchStageFlag(b: StageBundle, flag: number): FilterResult {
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

function searchEnemy(b: StageBundle, prefix: string): FilterResult {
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

function searchGold(b: StageBundle): FilterResult {
  const rows: FilterCell[][] = []
  b.categories.default.forEach((cat, i) => {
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
      { text: categoryLabel(b, groupIdx), catIndex: groupIdx },
      { text: mapNameOf(map), mapId: map.id },
    ])
  }
  return { title: '掃蕩不可', columns: ['分類', '地圖'], rows }
}

export function searchReward(b: StageBundle, r: number): FilterResult {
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

export function runSpecialFilterSearch(b: StageBundle, s: SpecialFilter): FilterResult {
  if (s.kind === 'mapflag') return searchMapFlag(b, Number(s.arg))
  if (s.kind === 'costmulti') return searchCostMulti(b)
  if (s.kind === 'stageflag') return searchStageFlag(b, Number(s.arg))
  if (s.kind === 'enemy') return searchEnemy(b, String(s.arg))
  return searchGold(b)
}

export function rewardFilterSearch(b: StageBundle, iconIndex: number): FilterResult {
  const id = rewardIdForIcon(`/img/r/${iconIndex}.png`, b.rewards, iconIndex)
  return searchReward(b, id)
}

export interface MapSelection {
  m1: number
  m2: number
  m3: number
}

export function selectionFromMapTarget(
  b: StageBundle,
  mode: StageMode,
  mapId: number,
  stageIdx: number | null,
): MapSelection | null {
  const cats = b.categories[mode] ?? []
  for (let i = 0; i < cats.length; i++) {
    const maps = categoryMaps(i, b, mode)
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

export type { MapData, StageData }