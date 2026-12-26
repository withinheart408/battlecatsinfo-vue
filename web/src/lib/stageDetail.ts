// Pure presentation helpers for the stage detail view. Keeping these out of
// StageView.vue makes them unit-testable and keeps the view focused on state.
import { numStr } from '@/domain/generated/common.mjs'
import type { Cat } from '@/domain/generated/unit.mjs'
import type { StageBundle } from '@/stores/stage'
import {
  QQ,
  StageLimit,
  createEnergy,
  formatStageTime,
  getDropData,
  getRarityString,
  parseEnemyLines,
  parseExStage,
  type MapData,
  type Reward,
  type StageCategory,
  type StageData,
  type StageMode,
} from '@/lib/stage'

export interface WarningLine {
  cls: string
  text: string
  abbr?: string
}

export function buildWarnings(
  map: MapData,
  stage: StageData,
  b: StageBundle,
  category: StageCategory | null | undefined,
): WarningLine[] {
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
  if (category?.forbid_gold_cpu || flags2 & 2) {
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
}

export function categoryMaps(catIndex: number, b: StageBundle, mode: StageMode): MapData[] {
  const cat = b.categories[mode]?.[catIndex]
  if (!cat) return []
  if (cat.maps) return cat.maps.map(id => b.mapById.get(id)).filter((m): m is MapData => !!m)
  const group = cat.group ?? catIndex
  return b.mapsByGroup.get(group) ?? []
}

export function formatGroupIds(ids: number[], cats: ReadonlyMap<number, Cat>): string {
  const names = ids.map(id => {
    const form = cats.get(id)?.forms?.[0]
    return form ? form.name || (form as unknown as { jp_name?: string }).jp_name || '?' : `#${id}`
  })
  return names.join('、')
}

export function combinedStageLimit(
  map: MapData | null | undefined,
  b: StageBundle | null | undefined,
  effectiveStar: number,
  stageIndex: number,
): StageLimit | null {
  const s = b?.schemes
  if (!map?.limit || !b || !s) return null
  const theStar = effectiveStar - 1
  const lim = new StageLimit()
  let matched = false
  for (const x of map.limit) {
    const l = new StageLimit(x, s.lmGrp)
    if ((l.star === -1 || l.star === theStar) && (l.sid === -1 || l.sid === stageIndex)) {
      lim.combine(l)
      matched = true
    }
  }
  return matched ? lim : null
}

export function buildLimitText(
  map: MapData | null | undefined,
  b: StageBundle | null | undefined,
  effectiveStar: number,
  stageIndex: number,
  cats: ReadonlyMap<number, Cat>,
): string {
  const lim = combinedStageLimit(map, b, effectiveStar, stageIndex)
  if (!lim || !b) return ''
  const parts: string[] = []
  if (lim.rare) parts.push('稀有度：' + getRarityString(b.rarities, lim.rare))
  if (lim.num) parts.push('最多可出戰角色數量：' + lim.num)
  if (lim.max && lim.min) parts.push(`生產成本${lim.min}元與${lim.max}元之間`)
  else if (lim.max) parts.push(`生產成本${lim.max}元以下`)
  else if (lim.min) parts.push(`生產成本${lim.min}元以上`)
  if (lim.line) parts.push('出陣列表：僅限第1頁')
  if (lim.group && lim.group[1].length) {
    if (lim.group[0] === 2) parts.push('無法出擊的角色：' + formatGroupIds(lim.group[1], cats))
    else parts.push('指定角色：' + formatGroupIds(lim.group[1], cats))
  }
  return parts.join('，')
}

export interface RewardRow {
  key: number
  name: string
  icon: string
  cid?: number
  chance: string
  limit: string
}

export function buildDropRows(stage: StageData | null | undefined, b: StageBundle): RewardRow[] {
  if (!stage?.drop) return []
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
}

export interface AbyssalRow {
  key: number
  name: string
  icon: string
  cid?: number
  count: string
}

export function buildAbyssalRows(
  stage: StageData | null | undefined,
  b: StageBundle,
): AbyssalRow[] {
  if (!stage?.abyssalRewards) return []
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
}

export interface MaterialRow {
  key: number
  name: string
  icon: string
  chance: string
}

export function buildMaterialRows(
  map: MapData | null | undefined,
  stage: StageData | null | undefined,
  b: StageBundle,
): MaterialRow[] {
  if (!map?.matDrops || !stage) return []
  const rows: MaterialRow[] = []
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
}

export function buildMatHeaderText(
  map: MapData | null | undefined,
  stage: StageData | null | undefined,
  effectiveStar: number,
): string {
  if (!stage || !map) return ''
  const mult = map.matMults?.[effectiveStar - 1]
  const n = ~~Math.round((stage.maxMat ?? 0) * (mult ?? NaN))
  return `抽選次數：${Number.isFinite(n) ? n : 0}回`
}

export interface TimeRow {
  key: number
  name: string
  icon: string
  cid?: number
  count: string
  time: string
}

export function buildTimeRows(
  stage: StageData | null | undefined,
  b: StageBundle,
): TimeRow[] {
  if (!stage?.time) return []
  const rows: TimeRow[] = []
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
}

export type ExInfo =
  | { kind: 'special'; text: string; stageIds: number[] }
  | { kind: 'table'; rows: { stageId: number; chance: string }[] }

export function buildExInfo(
  stage: StageData | null | undefined,
  b: StageBundle,
): ExInfo | null {
  if (!stage?.exStage) return null
  const parsed = parseExStage(stage.exStage)
  if (parsed.kind === 'special') {
    const ids = (parsed.stageIds ?? []).filter(id => b.stageById.has(id))
    return { kind: 'special', text: parsed.text ?? '', stageIds: ids }
  }
  if (parsed.kind === 'table') {
    return { kind: 'table', rows: parsed.rows ?? [] }
  }
  return null
}

export function buildEnemyRows(
  stage: StageData | null | undefined,
  b: StageBundle,
  categoryIndex: number,
  crownMult: number,
) {
  if (!stage) return []
  const { rows } = parseEnemyLines(stage, b.enemyNames, categoryIndex, crownMult)
  return rows.map(row => ({
    ...row,
    magText: row.hpMs === row.atkMs ? row.hpMs : `HP:${row.hpMs}, ATK:${row.atkMs}`,
  }))
}

export function formatStageTimeFor(stageFrames: boolean) {
  return (raw: string | undefined): string => {
    if (!raw) return ''
    return formatStageTime(raw, stageFrames)
  }
}

export function secondTimeText(
  row: { second: string; secondEnd: string },
  formatTime: (raw: string | undefined) => string,
): string {
  if (!row.second) return '-'
  const a = formatTime(row.second)
  if (row.secondEnd) return `${a}~${formatTime(row.secondEnd)}`
  return a
}

export function categoryTitle(
  category: StageCategory | null | undefined,
  map: MapData,
  stage: StageData,
  hasMapsList: boolean,
  jp: boolean,
): string {
  const catName = jp ? category?.name_jp || QQ : category?.name || QQ
  const mapName = jp ? map.nameJp || QQ : map.name || QQ
  const stageName = jp ? stage.nameJp || QQ : stage.name || QQ
  if (hasMapsList) return [mapName, stageName].join(' - ')
  return [catName, mapName, stageName].join(' - ')
}