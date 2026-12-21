// Pure helpers ported from the legacy template/js/stage.js page.
// Keeping them framework-free makes the stage view easier to read and test.

export const QQ = '？？？'

export interface StageCategory {
  name: string
  name_jp?: string
  name_en?: string
  group?: number
  maps?: number[]
  forbid_gold_cpu?: boolean
}

export interface StageCategories {
  default: StageCategory[]
  official: StageCategory[]
  custom: StageCategory[]
}

export interface MapData {
  id: number
  name?: string
  nameJp?: string
  stars?: number[]
  mapCond?: number
  stageCond?: number
  matDrops?: number[]
  matMults?: number[]
  flags?: number
  wait?: string
  resetMode?: number
  specialCond?: string
  invalidCombos?: string
  limit?: number[][]
  costmulti?: string
}

export interface StageData {
  id: number
  name?: string
  nameJp?: string
  xp: number
  hp: number
  energy: number
  len: number
  diff?: number
  rand: number
  drop?: number[][]
  abyssalRewards?: number[][]
  time?: number[][]
  maxMat?: number
  flags?: number
  max: number
  minSpawn: number
  bg: number
  enemyLines: string
  exStage?: string
}

export interface Reward {
  id: number
  name: string
  icon: string
  cid?: number
}

export interface FixedLineupTreasure {
  empty_default?: boolean
  chapters?: [number, number][]
  raw?: Record<string, number>
}

export interface FixedLineup {
  units?: [number, number, number, number][]
  treasure?: FixedLineupTreasure
  tech?: [number, number][]
  cannon?: { type: number; level: number }
}

export interface StageScheme {
  lmGrp: Record<string, [number, number[]]>
  grpName: string[]
  conditions: Record<string, any>
  matDrops: number[]
  resetModes: string[]
  fixedLineup: Record<string, FixedLineup>
  stageTips: Record<string, string[]>
  techNames: string[]
  cannonNames: string[]
  mainChapters: string[]
}

export type StageMode = 'default' | 'official' | 'custom'

export interface StageSelection {
  m1: number
  m2: number
  m3: number
  star: number
}

export function fromV(s: number): number {
  switch (s) {
    case 0:
    case 1:
    case 2:
    case 3:
    case 4:
      return s
    case 6:
      return 5
    case 7:
      return 6
    case 11:
      return 7
    case 12:
      return 8
    case 13:
      return 9
    case 14:
      return 10
    case 24:
      return 11
    case 25:
      return 12
    case 27:
      return 13
    case 31:
      return 14
    case 33:
      return 15
    case 34:
      return 16
    case 36:
      return 17
    case 37:
      return 18
    default:
      return 1
  }
}

export function fixStar(s: unknown): number {
  let n = parseInt(String(s ?? ''), 10)
  if (Number.isNaN(n) || n < 1 || n > 4) n = 1
  return n
}

export function mapNameOf(map: MapData | undefined): string {
  return map?.name || map?.nameJp || QQ
}

export function stageNameOf(stage: StageData | undefined): string {
  return stage?.name || stage?.nameJp || QQ
}

/** Display name for map options, honouring the 關卡語言 preference. */
export function mapDisplayName(
  map: MapData,
  index: number,
  categoryIndex: number,
  hasMapsList: boolean,
  stagel: number,
): string {
  let name: string
  if (stagel === 1) {
    name = map.nameJp || QQ
  } else if (stagel === 2) {
    name = [map.name, map.nameJp].filter(Boolean).join('/')
  } else {
    name = map.name || map.nameJp || QQ
  }
  if (!hasMapsList) {
    // Legacy auto numbering: SoL / UL / ZL are 1-based, most others 0-based.
    if ([0, 9, 16].includes(categoryIndex)) {
      name = `${index + 1}. ${name}`
    } else if (![3, 5, 8, 14, 15, 17, 18].includes(categoryIndex)) {
      name = `${index}. ${name}`
    }
  }
  return name
}

export function stageDisplayName(stage: StageData, stagel: number): string {
  if (stagel === 1) return stage.nameJp || QQ
  if (stagel === 2) return [stage.name, stage.nameJp].filter(Boolean).join('/')
  return stage.name || stage.nameJp || QQ
}

export function createEnergy(energy: number, rewards: Record<string, Reward>): string {
  if (energy > 1000) {
    const count = energy % 1000
    const id = Math.trunc(energy / 1000)
    const reward = rewards[id]
    return `${reward?.name} ×${count}`
  }
  return numText(energy)
}

let numFormatter: Intl.NumberFormat | null = null
export function numText(n: number): string {
  if (!numFormatter) {
    numFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
  }
  return numFormatter.format(n)
}

/** Priority/lazy reward id resolution used by the legacy filter icon panel. */
export function rewardIdForIcon(icon: string, rewards: Record<string, Reward>, fallback: number): number {
  let r = fallback
  for (const reward of Object.values(rewards)) {
    if (reward.id >= 999) break
    if (reward.icon === icon) r = reward.id
  }
  return r
}

export interface ParsedEnemyLine {
  enemyId: number
  name: string
  count: string
  tower: string
  towerIsRawHp: boolean
  first: string
  second: string
  secondEnd: string
  catDeaths: string
  stageMult: number
  stageAtkMult: number
  noStageMag: boolean
  hpMs: string
  atkMs: string
  bossSuffix: string
}

export function parseEnemyLines(
  stage: StageData,
  eName: (string | undefined)[],
  categoryIndex: number,
  crownMult: number,
): { rows: ParsedEnemyLine[]; enemyIds: number[] } {
  const rows: ParsedEnemyLine[] = []
  const enemyIds: number[] = []
  const m = crownMult / 100
  for (const line of stage.enemyLines.split('|')) {
    if (!line) continue
    const strs = line.split(',')
    const enemyId = parseInt(strs[0], 36)
    enemyIds.push(enemyId)

    let stageMult: number
    let stageAtkMult: number
    if (strs[7]?.includes('+')) {
      const [a, b] = strs[7].split('+')
      stageMult = parseInt(a || '2s', 36)
      stageAtkMult = parseInt(b || '2s', 36)
    } else {
      stageMult = stageAtkMult = parseInt(strs[7] || '2s', 36)
    }
    const noStageMag = strs[6]?.length === 2
    let hpMs: string
    let atkMs: string
    if (noStageMag) {
      hpMs = `${~~(stageMult * m)}%`
      atkMs = `${stageAtkMult}%`
    } else {
      hpMs = `${~~(stageMult * m)}%`
      atkMs = `${~~(stageAtkMult * m)}%`
    }
    const tower = strs[5] ?? ''
    const towerIsRawHp = parseInt(tower, 10) > 100 || [5, 7].includes(categoryIndex)
    let bossSuffix = ''
    if (strs[6]?.length === 2) bossSuffix = '（敵塔）'
    if (strs[6]?.[0] === '2') bossSuffix += '（魔王、震波）'
    else if (strs[6]?.[0] === '1') bossSuffix += '（魔王）'

    rows.push({
      enemyId,
      name: eName[enemyId] || '?',
      count: strs[1] || '無限',
      tower: towerIsRawHp ? tower : `${tower}%`,
      towerIsRawHp,
      first: strs[2] ?? '',
      second: strs[3] ?? '',
      secondEnd: strs[4] ?? '',
      catDeaths: strs[8] || '',
      stageMult,
      stageAtkMult,
      noStageMag,
      hpMs,
      atkMs,
      bossSuffix,
    })
  }
  return { rows, enemyIds }
}

export function formatStageTime(raw: string | number, stageF: boolean): string {
  if (!stageF) return String(raw)
  const n = parseInt(String(raw), 10)
  return `${numText(n / 30)}s`
}

/** Port of legacy getDropData(). */
export function getDropData(drops: number[][], stage: StageData): number[] {
  const ints = drops.map(d => d[0])
  const sum = ints.reduce((acc, x) => acc + x, 0)

  if (sum === 1000) {
    return ints.map(x => x / 10)
  }
  if (stage.rand === -3) {
    const c = Math.floor(100 / drops.length)
    return ints.map(() => c)
  }
  if (sum === 100) {
    return ints
  }
  if (sum > 100 && (stage.rand === 0 || stage.rand === 1)) {
    const once: number[] = []
    let rest = 100
    let sliced = ints
    if (ints[0] === 100) {
      sliced = ints.slice(1)
      once.push(100)
    }
    return once.concat(
      sliced.map((x) => {
        const filter = (rest * x) / 100
        rest -= filter
        return filter
      }),
    )
  }
  if (stage.rand === -4) {
    return ints.map(x => (x * 100) / sum)
  }
  return ints
}

export class StageLimit {
  star: number
  sid: number
  rare: number
  num: number
  line: number
  min: number
  max: number
  group: [number, number[]] | undefined

  constructor(x?: number[], lmGrp?: Record<string, [number, number[]]>) {
    if (x !== undefined) {
      this.star = x[0]
      this.sid = x[1]
      this.rare = x[2]
      this.num = x[3]
      this.line = x[4]
      this.min = x[5]
      this.max = x[6]
      this.group = lmGrp?.[x[7]]
    } else {
      this.star = -1
      this.sid = -1
      this.rare = 0
      this.num = 0
      this.line = 0
      this.min = 0
      this.max = 0
      this.group = undefined
    }
  }

  combine(other: StageLimit): void {
    if (this.rare === 0) this.rare = other.rare
    else if (other.rare !== 0) this.rare &= other.rare
    if (this.num * other.num > 0) this.num = Math.min(this.num, other.num)
    else this.num = Math.max(this.num, other.num)
    this.line |= other.line
    this.min = Math.max(this.min, other.min)
    this.max = this.max > 0 && other.max > 0 ? Math.min(this.max, other.max) : this.max + other.max
    if (typeof other.group !== 'undefined') {
      if (typeof this.group !== 'undefined') {
        this.group = StageLimit.merge(this.group, other.group)
      } else {
        this.group = other.group
      }
    }
  }

  static merge(g1: [number, number[]], g2: [number, number[]]): [number, number[]] {
    const group: [number, number[]] = [g1[0], [...g1[1]]]
    if (g1[0] === 0 && g2[0] === 0) {
      group[1] = g1[1].filter(x => g2[1].includes(x))
    } else if (g1[0] === 0 && g2[0] === 2) {
      group[1] = group[1].filter(x => g2[1].includes(x))
    } else if (g1[0] === 2 && g2[0] === 0) {
      group[0] = 0
      for (const x of g2[1]) {
        if (!group[1].includes(x)) group[1].push(x)
      }
      group[1] = group[1].filter(x => g1[1].includes(x))
    } else if (g1[0] === 2 && g2[0] === 2) {
      for (const x of g2[1]) {
        if (!group[1].includes(x)) group[1].push(x)
      }
    }
    return group
  }
}

export function getRarityString(rarities: string[], rare: number): string {
  const strs: string[] = []
  let y = 0
  for (let i = 1; i < 64; i <<= 1) {
    if (rare & i) strs.push(rarities[y])
    ++y
  }
  return strs.join('、')
}

export type ConditionNode =
  | { kind: 'text'; text: string }
  | { kind: 'map'; prefix: string; mapId: number; linkStageIndex?: number; suffix?: string }
  | { kind: 'list'; parts: { op?: string; prefix: string; mapId: number }[] }

function decodeConditionMapId(raw: number, isList: boolean): number {
  const x = Math.abs(raw) % 100000
  const mc = fromV(~~(x / 1000))
  let sm = x % 1000
  if (isList && mc === 3) {
    const table: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5, 8: 6 }
    sm = table[sm]
  }
  return mc * 1000 + sm
}

/** Port of legacy getConditionHTML() that returns structured nodes for Vue. */
export function parseCondition(obj: number, conditions: Record<string, any>): ConditionNode {
  if (obj > 100000) {
    return { kind: 'map', prefix: '通過', mapId: decodeConditionMapId(obj, false) }
  }
  const cond = conditions[obj]
  if (!cond) return { kind: 'text', text: QQ }
  if (typeof cond === 'string') return { kind: 'text', text: cond }
  if (Object.hasOwn(cond, 'stage')) {
    const x = Math.abs(cond.condition) % 100000
    const mc = fromV(~~(x / 1000))
    const sm = x % 1000
    const mapId = mc * 1000 + sm
    const st = cond.stage
    return {
      kind: 'map',
      prefix: '通過',
      mapId,
      linkStageIndex: st,
      suffix: `第${st + 1}關`,
    }
  }
  const parts: { op?: string; prefix: string; mapId: number }[] = []
  let last = 0
  let first = true
  for (const y of cond.condition as number[]) {
    const ay = Math.abs(y)
    const mapId = decodeConditionMapId(y, true)
    const part: { op?: string; prefix: string; mapId: number } = {
      prefix: ay > 200000 ? '通過' : '玩過',
      mapId,
    }
    if (!first) part.op = Math.sign(y) !== Math.sign(last) ? '或' : '及'
    parts.push(part)
    first = false
    last = y
  }
  return { kind: 'list', parts }
}

/** Build /stage?s=m1-m2-m3 (or ?s=m1-m2) for default-view links. */
export function stageQueryFromIds(
  categories: StageCategory[],
  _maps: Map<number, MapData>,
  allMaps: MapData[],
  stageId: number | null,
  isMap: boolean,
): string {
  const mapId = isMap ? stageId! : Math.floor(stageId! / 1000)
  const stageIdx = isMap ? undefined : stageId! % 1000
  const group = Math.floor(mapId / 1000)
  let m1 = categories.findIndex(c => (c.maps ? c.maps.includes(mapId) : (c.group ?? 0) === group))
  if (m1 < 0) m1 = 0
  const cat = categories[m1]
  let m2: number
  if (cat?.maps) {
    m2 = cat.maps.indexOf(mapId)
    if (m2 < 0) m2 = 0
  } else {
    const groupMaps = allMaps.filter(m => Math.floor(m.id / 1000) === (cat?.group ?? m1))
    m2 = groupMaps.findIndex(m => m.id === mapId)
    if (m2 < 0) m2 = 0
  }
  return stageIdx === undefined ? `${m1}-${m2}` : `${m1}-${m2}-${stageIdx}`
}

export function parseConditionToMapQuery(
  categories: StageCategory[],
  maps: Map<number, MapData>,
  allMaps: MapData[],
  mapId: number,
): string {
  return stageQueryFromIds(categories, maps, allMaps, mapId, true)
}

export interface ExStageInfo {
  kind: 'special' | 'list' | 'table'
  text?: string
  stageIds?: number[]
  rows?: { stageId: number; chance: string }[]
}

/** Parse stage.exStage ($ separated). */
export function parseExStage(ex: string): ExStageInfo {
  const parts = ex.split('$')
  if (parts[0]) {
    const [exChance, exMapID, exStageIDMin, exStageIDMax] = parts[0].split(',')
    let text: string
    if (exChance === '?') {
      text = '對應緊急關卡（類似不死生物來襲）'
    } else if (exStageIDMin !== exStageIDMax) {
      text = exChance === '100'
        ? '必定出現以下EX關卡：（各EX關卡平分出現機率）'
        : `EX關卡：（出現機率：${exChance}%，各EX關卡平分出現機率）`
    } else {
      text = exChance === '100' ? '必定出現以下EX關卡：' : `EX關卡：（出現機率：${exChance}%）`
    }
    const start = 4000000 + parseInt(exMapID, 10) * 1000
    const min = parseInt(exStageIDMin, 10)
    const max = parseInt(exStageIDMax, 10)
    const stageIds: number[] = []
    for (let id = start + min; id <= start + max; ++id) stageIds.push(id)
    return { kind: 'special', text, stageIds }
  }
  if (parts[1]) {
    const [exStage, exChance] = parts[1].split('|')
    const ids = exStage.split(',')
    const chances = exChance.split(',')
    return {
      kind: 'table',
      rows: ids.map((s, i) => ({ stageId: parseInt(s, 36), chance: chances[i] })),
    }
  }
  return { kind: 'list' }
}