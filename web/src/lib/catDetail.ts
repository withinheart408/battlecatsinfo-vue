/**
 * Display logic for the cat detail page. The legacy site built this table with
 * direct DOM writes in `template/js/unit.js`; here the same domain calculations
 * are exposed as typed data so Vue components stay declarative and testable.
 */
import {
  config,
  displayRange,
  displaySpeed,
  floor,
  getCombinations,
  numStr,
  numStrT,
} from '@/domain/generated/common.mjs'
import {
  AB_ATKBASE,
  AB_DSHIELD,
  AB_EKILL,
  AB_GOOD,
  AB_IMUATK,
  AB_KAIJIN,
  AB_MASSIVE,
  AB_MASSIVES,
  AB_BAIL,
  AB_BSTHUNT,
  AB_RESIST,
  AB_RESISTS,
  AB_SAGE,
  AB_SHORTENED_CD,
  AB_WKILL,
  AB_WEAK,
  ATK_LD,
  ATK_MULTI_AB,
  ATK_OMNI,
  ATK_RANGE,
  ATK_KB_REVENGE,
  EFFECTS,
  HP_MULTI_AB,
  MULTI_AB,
  TB_DEMON,
  TB_INFN,
  TRAIT_ALL,
  TRAIT_NO_TREASURE,
  TRAIT_TREASURE,
  catEnv,
  units_scheme,
  type Cat,
  type CatForm,
} from '@/domain/generated/unit.mjs'
import type { FormattedCombo } from '@/types'
import type { MapData } from '@/lib/stage'

export interface AbilityEntry {
  abNo: number
  text: string
  link?: string
  tooltip?: string
  interactive?: boolean
}

export interface StatCell {
  lines: string[]
}

export interface DetailedFormTable {
  levels: number[]
  hp: StatCell[]
  hpKb: StatCell[]
  atk: StatCell[]
  dps: StatCell[]
  tba: string
  pre: string
  rangeLines: string[]
  attackF: string
  backswing: string
  kb: number
  speed: string
  cd: string
  prices: [string, string, string]
  attackType: string
  attackTypeIcons: string[]
  consecutiveAttack: string | null
  kbRevenge: boolean
  traitIcons: string[]
  immunity: ImuItem[]
  resists: ResItem[]
  abilities: AbilityEntry[]
  effects: AbilityEntry[]
}

export interface SimpleFormStats {
  hp: string[]
  atk: string[]
  dps: string[]
  kb: number
  speed: string
  range: string
  attackF: string
  pre: string
  backswing: string
  price: string
  cd: string
  tba: string
  attackType: string
  attackTypeIcons: string[]
  consecutiveAttack: string | null
  traitIcons: string[]
  ranges: string[]
  immunity: ImuItem[]
  resists: ResItem[]
  abilities: AbilityEntry[]
  effects: AbilityEntry[]
}

export interface ImuItem {
  icons: string[]
  text: string
}

export interface ResItem {
  icon: string
  text: string
}

export interface ObtainRow {
  kind: 'obtain' | 'evolve'
  label: string
  text: string
  link?: { href: string; text: string; external?: boolean }
  tail?: string
}

export interface CatComboRow {
  name: string
  desc: string
  requirement: string | null
  category: string | undefined
  units: [number, number][]
}

export interface TalentInfoRow {
  name: string
  info: string[] | null
}

export interface TalentCostTable {
  names: string[]
  costs: number[]
  maxLvs: number[]
  rows: { lv: number; cells: (number | null)[] }[]
  totals: number[]
  grandTotal: number
}

export interface ChartSeries {
  title: string
  yLabel: string
  points: { x: number; y: number }[]
}

export const CHINESE_NUMBERS = ['一', '二', '三', '四'] as const

export const ENV_OPTIONS: [string, string | string[]][] = [
  ['-', '-'],
  ['基座', 'LvMax: 減輕 15% 傷害'],
  ['角色攻擊力', ['【小】: +10%', '【中】: +15%']],
  ['角色體力', ['【小】: +10%', '【中】: +20%']],
  ['角色移動速度', ['【小】: +10%', '【中】: +15%']],
  ['研究力', ['【小】: -26.4F', '【中】: -52.8F', '【大】: -79.2F']],
  ['「會心一擊」的發動率', ['【小】: +1%', '【中】: +2%']],
  ['「善於攻擊」的效果', ['【小】: +10%', '【中】: +20%']],
  ['「超大傷害」的效果', ['【小】: +10%', '【中】: +20%']],
  ['「很耐打」的效果', ['【小】: +10%', '【中】: +20%', '【大】: +30%']],
  ['「使動作變慢」的效果', ['【小】: +10%', '【中】: +20%', '【大】: +30%']],
  ['「使動作停止」的效果', ['【小】: +10%', '【中】: +20%']],
  ['「攻擊力下降」的效果', ['【小】: +10%', '【中】: +20%', '【大】: +30%']],
  ['「攻擊力上升」的效果', ['【小】: +20%', '【中】: +30%']],
  ['「終結魔女」的效果', '【究極】: +400%'],
  ['「終結使徒」的效果', '【究極】: +400%'],
  ['「怪人特效」的效果', '【賦予】'],
]

export const ENV_VALUES: (number | number[])[] = [
  1,
  [20],
  [10, 15],
  [10, 20],
  [10, 15],
  [264, 528, 792],
  [1, 2],
  [10, 20],
  [10, 20],
  [10, 20, 30],
  [10, 20, 30],
  [10, 20],
  [10, 20, 30],
  [20, 30],
  [400],
  [400],
  [2500],
]

export const ORB_TRAIT_OPTIONS = [
  '-',
  '紅色敵人',
  '飄浮敵人',
  '黑色敵人',
  '鋼鐵敵人',
  '天使敵人',
  '異星戰士',
  '不死生物',
  '古代種',
  '無屬性敵人（尚未開放）',
  '惡魔',
]

export const ORB_EFFECT_OPTIONS = [
  '-',
  '提升傷害',
  '減輕傷害',
  '強化善於攻擊',
  '強化超大傷害',
  '強化很耐打',
]

export const ORB_GRADE_OPTIONS = ['-', 'D', 'C', 'B', 'A', 'S']

export const ORB_TYPES = ['atk', 'hp', 'good', 'massive', 'resist'] as const

export const ORB_COORDINATES1 = [
  1, 1, // red
  88, 1, // float
  175, 1, // black
  262, 1, // metal
  349, 1, // angel
  1, 88, // alien
  88, 88, // zombie
  175, 88, // relic
  262, 88, // white
  349, 88, // demon
]

export const ORB_COORDINATES2 = [
  1, 1, // attack up
  88, 1, // defense up
  175, 1, // strong against
  1, 88, // massive
  88, 88, // resist
]

export interface OrbRowState {
  trait: number
  effect: number
  grade: number
}

export function catDisplayName(cat: Cat): { primary: string; secondary: string } {
  const names = cat.forms.map(f => f.name).filter(Boolean).join(' → ')
  const jp = cat.forms.map(f => f.jpName).filter(Boolean).join(' → ')
  return { primary: names || jp, secondary: names ? jp : '' }
}

export function formDisplayName(form: CatForm): string {
  return form.name || form.jpName || '?'
}

export function catHasSuperTalents(cat: Cat): boolean {
  const talents = cat.talents as Int16Array | undefined
  if (!talents) return false
  for (let i = 1; i < 155; i += 14) {
    if (!talents[i]) break
    if (talents[i + 13] === 1) return true
  }
  return false
}

export function buildAbilityEntries(form: CatForm, layout = 1): AbilityEntry[] {
  const interactiveSet = layout === 2
    ? new Set([...MULTI_AB, AB_SHORTENED_CD, AB_IMUATK])
    : MULTI_AB
  return [...form.abilityDescriptions(layout)].map((entry: AbilityEntry) => ({
    ...entry,
    interactive: interactiveSet.has(entry.abNo),
  }))
}

export function buildTraitIcons(form: CatForm): string[] {
  const trait = form.trait as number
  const icons: string[] = []
  if (!trait) return icons
  for (let x = 1, i = 0; x <= TB_DEMON; x <<= 1, i++) {
    if (trait & x) icons.push(`/img/i/e/${i}.png`)
  }
  return icons
}

export function buildImuItems(unit: CatForm): ImuItem[] {
  const imu = unit.imu as number
  if (!imu) return []
  const icons: string[] = []
  const names: string[] = []
  for (let x = 1, i = 0; x <= 2048; x <<= 1, ++i) {
    if (!(imu & x)) continue
    icons.push(`/img/i/m/${i}.png`)
    names.push(units_scheme.immunes[i])
  }
  const text = names.length === 1 ? `${names.join('')}無效` : `無效（${names.join('、')}）`
  return [{ icons, text }]
}

export function buildResItems(unit: CatForm): ResItem[] {
  const res = unit.res as Record<string, number> | undefined
  if (!res) return []
  return Object.entries(res).map(([k, v]) => ({
    icon: `/img/i/r/${k}.png`,
    text: String(units_scheme.resists[Number(k)]).replace('$', String(v)),
  }))
}

export function buildAttackType(form: CatForm): { text: string; icons: string[] } {
  const atkType = form.atkType as number
  let text = ''
  const icons: string[] = []
  if (atkType & ATK_RANGE) icons.push('/img/i/o/0.png')
  else icons.push('/img/i/o/1.png')
  if (atkType & ATK_LD) icons.push('/img/i/o/2.png')
  if (atkType & ATK_OMNI) icons.push('/img/i/o/3.png')
  if (atkType & ATK_KB_REVENGE) icons.push('/img/i/o/4.png')

  if (atkType & ATK_OMNI) text += '全方位'
  else if (atkType & ATK_LD) text += '遠方'
  text += (atkType & ATK_RANGE) ? '範圍攻擊' : '單體攻擊'
  if (atkType & ATK_KB_REVENGE) text += '・擊退反擊'
  return { text, icons }
}

export function formatRangeLines(form: CatForm): string[] {
  const lds = form.lds as number[] | undefined
  if (!lds) return [displayRange(form.range as number)]
  const nums = '①②③'
  const lines = [`接觸點${displayRange(form.range as number)}`, '範圍']
  const ldr = form.ldr as number[]
  for (let i = 0; i < lds.length; ++i) {
    const x = lds[i]
    const y = x + ldr[i]
    lines.push(
      x <= y
        ? `${nums[i]}${displayRange(x)}～${displayRange(y)}`
        : `${nums[i]}${displayRange(y)}～${displayRange(x)}`,
    )
  }
  return lines
}

export function formatRangeCompact(form: CatForm): string[] {
  const lds = form.lds as number[] | undefined
  if (!lds) return []
  const ldr = form.ldr as number[]
  return lds.map((x, i) => {
    const y = x + ldr[i]
    return x <= y
      ? `${displayRange(x)}～${displayRange(y)}`
      : `${displayRange(y)}～${displayRange(x)}`
  })
}

export function formatPreDelay(form: CatForm): string {
  let text = numStrT(form.pre as number)
  if (form.pre1) text += `/${numStrT(form.pre1)}`
  if (form.pre2) text += `/${numStrT(form.pre2)}`
  return text
}

export function formatConsecutiveAttack(form: CatForm): string | null {
  const info = form.info as Record<string, number>
  if (!info.atk1 && !info.atk2) return null
  const atkNum = info.atk2 ? 3 : 2
  const total = info.atk + info.atk1 + info.atk2
  const percents = [info.atk, info.atk1, info.atk2]
    .slice(0, atkNum)
    .map(x => `${numStr((x / total) * 100)} %`)
  return `${atkNum}回連續攻擊（傷害 ${percents.join(' / ')}）${form.getAbiString()}`
}

export function formatTraitNames(unit: { trait: number; info: Record<string, unknown> }, short = false): string {
  const trait = unit.trait
  const key = short ? 'short_names' : 'names'
  const names: string[] = []
  for (let x = 1, i = 0; x <= TB_DEMON; x <<= 1, i++) {
    if (trait & x) names.push(units_scheme.traits[key][i])
  }
  return names.join('・')
}

function getAbilityShortNames(abs: number[]): string[] {
  return abs.map(x => units_scheme.abilities.short_names[x])
}

function formatAtk(atks: number[]): string {
  return atks.map(x => numStr(floor(x))).join('/')
}

function formatAtk2(atks: number[], attackF: number): string {
  return atks.map(x => numStr(floor(floor(x) / attackF))).join('/')
}

function formatDPS(atks: number[], attackF: number): string {
  return numStr(floor((30 * atks.reduce((rv, x) => rv + floor(x), 0)) / attackF))
}

function hpCellLines(form: CatForm, Cs: number[][], kb = 1, plus = false): string[] {
  const prefix = plus ? '+' : ''
  const lines = [
    prefix + numStr(floor((catEnv._orbs.hp ? form.getthp({ filter: [] }) : form.hp) / kb)),
  ]
  if (plus) return lines
  for (const line of Cs) {
    const filter = new Set(line)
    if (
      (filter.has(AB_EKILL) || filter.has(AB_WKILL)) &&
      (filter.has(AB_GOOD) || filter.has(AB_RESIST) || filter.has(AB_RESISTS) ||
        filter.has(AB_BSTHUNT) || filter.has(AB_BAIL) || filter.has(AB_SAGE))
    ) continue
    const count = Number(filter.has(AB_BSTHUNT)) + Number(filter.has(AB_BAIL)) +
      Number(filter.has(AB_SAGE)) + Number(filter.has(AB_KAIJIN))
    if (count > 1) continue
    if (count && (filter.has(AB_IMUATK) || filter.has(AB_WEAK))) {
      if (!(filter.has(AB_GOOD) || filter.has(AB_RESIST) || filter.has(AB_RESISTS))) {
        if (
          Object.hasOwn(form.ab, AB_GOOD) ||
          Object.hasOwn(form.ab, AB_RESIST) ||
          Object.hasOwn(form.ab, AB_RESISTS)
        ) continue
      }
    }
    const hp = numStr(floor(form.getthp({ filter })) / kb)
    let s = `${getAbilityShortNames(line).join('・')}:${prefix}${hp}`
    if (form.trait & TRAIT_TREASURE && form.trait & TRAIT_NO_TREASURE) {
      const hpNoTrea = numStr(floor(form.getthp({ filter, traits: TRAIT_NO_TREASURE })) / kb)
      if (hp !== hpNoTrea) {
        s += `（${form.getTraitShortNames(TRAIT_TREASURE)}）/${prefix}${hpNoTrea}（${form.getTraitShortNames(TRAIT_NO_TREASURE)}）`
      }
    }
    lines.push(s)
  }
  return lines
}

function atkCellLines(
  form: CatForm,
  Cs: number[][],
  dpsMode = false,
  plus = false,
): { lines: string[]; maxLen: number } {
  const prefix = plus ? '+' : ''
  const fmt = dpsMode ? formatDPS : formatAtk2
  const mode = dpsMode ? 'expected' : 'max'
  let attackF = dpsMode ? (form.attackF as number) : 1
  if (plus) attackF *= 5
  const firstLine = prefix + fmt(
    catEnv._orbs.atk
      ? form.gettatks({ traits: TRAIT_ALL, filter: [], mode, metal: false })
      : form.getatks(),
    attackF,
  )
  const lines = [firstLine]
  let maxLen = firstLine.length
  if (plus) return { lines, maxLen }

  for (const line of Cs) {
    const filter = new Set(line)
    if (
      (filter.has(AB_EKILL) || filter.has(AB_WKILL)) &&
      (filter.has(AB_GOOD) || filter.has(AB_MASSIVE) || filter.has(AB_MASSIVES) ||
        filter.has(AB_BSTHUNT) || filter.has(AB_BAIL) || filter.has(AB_SAGE))
    ) continue
    const count = Number(filter.has(AB_BSTHUNT)) + Number(filter.has(AB_BAIL)) +
      Number(filter.has(AB_SAGE)) + Number(filter.has(AB_KAIJIN))
    if (count > 1) continue

    const traits = filter.has(AB_ATKBASE) ? 0 : (TRAIT_ALL ^ TB_INFN)
    const atks = fmt(
      form.gettatks({ traits, filter, mode, metal: false }),
      attackF,
    )
    let s = `${getAbilityShortNames(line).join('・')}:${prefix}${atks}`
    if (form.trait & TRAIT_TREASURE && form.trait & TRAIT_NO_TREASURE) {
      const atksNoTrea = fmt(
        form.gettatks({ traits: TRAIT_NO_TREASURE, filter, mode, metal: false }),
        attackF,
      )
      if (atks !== atksNoTrea) {
        s += `（${form.getTraitShortNames(TRAIT_TREASURE)}）/${prefix}${atksNoTrea}（${form.getTraitShortNames(TRAIT_NO_TREASURE)}）`
      }
    }
    maxLen = Math.max(s.length, maxLen)
    lines.push(s)
  }
  return { lines, maxLen }
}

function levelsDesc(...levels: number[]): number[] {
  return levels.sort((a, b) => b - a)
}

export function defaultDetailedLevels(cat: Cat, form: CatForm, superTalents = false): number[] {
  // 高等级排前面，手机首屏优先看到满级/高等级数据
  if (form.lvc > 2 || superTalents) return levelsDesc(60, 65, 70, 75, 80)
  switch (form.lvc) {
    case 0:
      return (cat.maxLevel as number) < 50 ? levelsDesc(1, 10, 20, 25, 30) : levelsDesc(1, 10, 20, 30, 50)
    case 2:
      if (cat.evol4Req || (cat.maxLevel as number) >= 60) return levelsDesc(30, 40, 50, 60, 70)
      if (cat.evolReq) return levelsDesc(30, 35, 40, 45, 50)
      return levelsDesc(20, 30, 40, 45, 50)
    default:
      return (cat.maxLevel as number) < 50 ? levelsDesc(10, 15, 20, 25, 30) : levelsDesc(10, 20, 30, 40, 50)
  }
}

export function defaultSimpleLevel(form: CatForm, hasSuper: boolean): number {
  return form.lvc === 3 || hasSuper ? 60 : 50
}

export function cooldownLabel(
  form: CatForm,
  selectedAbilities?: Set<number>,
): string {
  const minCd = 60
  const treasureTechReduce = 264
  const comboReduce = floor(catEnv.combo_cd / 10)
  let cd = Math.max(minCd, (form.info as Record<string, number>).cd - treasureTechReduce - comboReduce)
  if (
    selectedAbilities?.has(AB_SHORTENED_CD) &&
    Object.hasOwn(form.ab, AB_SHORTENED_CD)
  ) {
    cd -= floor((cd * form.ab[AB_SHORTENED_CD][0]) / 100)
  }
  return numStrT(cd)
}

function classifyAbilities(entries: AbilityEntry[]): { abilities: AbilityEntry[]; effects: AbilityEntry[] } {
  const abilities: AbilityEntry[] = []
  const effects: AbilityEntry[] = []
  for (const entry of entries) {
    if (EFFECTS.has(entry.abNo)) effects.push(entry)
    else abilities.push(entry)
  }
  return { abilities, effects }
}

function applyTalentSetup(
  cat: Cat,
  form: CatForm,
  talentLevels?: number[] | null,
  superTalentLevels?: number[] | null,
): CatForm {
  const f = form.clone() as CatForm
  if (talentLevels) f.applyTalents(talentLevels)
  if (superTalentLevels) f.applySuperTalents(superTalentLevels)
  return f
}

export function computeDetailedTable(options: {
  cat: Cat
  form: CatForm
  levels?: number[]
  talentLevels?: number[] | null
  superTalentLevels?: number[] | null
  enableKaijin?: boolean
}): DetailedFormTable {
  const { cat, form, enableKaijin = false } = options
  const levels = options.levels ?? defaultDetailedLevels(cat, form, !!options.superTalentLevels)
  const f = applyTalentSetup(cat, form, options.talentLevels, options.superTalentLevels)
  if (enableKaijin) f.ab[AB_KAIJIN] = null

  const ABF = Object.keys(f.ab).map(Number)
  const HCs = getCombinations(ABF.filter(x => HP_MULTI_AB.has(x)))
  const ACs = getCombinations(ABF.filter(x => ATK_MULTI_AB.has(x)))
  const hp: StatCell[] = []
  const hpKb: StatCell[] = []
  const atk: StatCell[] = []
  const dps: StatCell[] = []
  const lvMax = cat.maxLevel as number

  f._plusLv = 0
  for (const lv of levels) {
    f._baseLv = lv
    if (lv > lvMax) {
      hp.push({ lines: ['-'] })
      hpKb.push({ lines: ['-'] })
      atk.push({ lines: ['-'] })
      dps.push({ lines: ['-'] })
    } else {
      hp.push({ lines: hpCellLines(f, HCs) })
      hpKb.push({ lines: hpCellLines(f, HCs, f.kb as number) })
      atk.push({ lines: atkCellLines(f, ACs, false).lines })
      dps.push({ lines: atkCellLines(f, ACs, true).lines })
    }
  }
  f._baseLv = 1
  hp.push({ lines: hpCellLines(f, HCs, 5, true) })
  hpKb.push({ lines: hpCellLines(f, HCs, 5 * (f.kb as number), true) })
  atk.push({ lines: atkCellLines(f, ACs, false, true).lines })
  dps.push({ lines: atkCellLines(f, ACs, true, true).lines })

  const entries = buildAbilityEntries(f, 1)
  const { abilities, effects } = classifyAbilities(entries)
  const attackType = buildAttackType(f)
  return {
    levels,
    hp,
    hpKb,
    atk,
    dps,
    tba: numStrT(f.tba as number),
    pre: formatPreDelay(f),
    rangeLines: formatRangeLines(f),
    attackF: numStrT(f.attackF as number).replace('秒', '秒/下'),
    backswing: numStrT(f.backswing as number),
    kb: f.kb as number,
    speed: displaySpeed(f.speed as number),
    cd: cooldownLabel(f),
    prices: [
      numStr(f.info.price as number),
      numStr((f.info.price as number) * 1.5),
      numStr((f.info.price as number) * 2),
    ],
    attackType: attackType.text,
    attackTypeIcons: attackType.icons,
    consecutiveAttack: formatConsecutiveAttack(f),
    kbRevenge: Boolean((f.atkType as number) & ATK_KB_REVENGE),
    traitIcons: buildTraitIcons(f),
    immunity: buildImuItems(f),
    resists: buildResItems(f),
    abilities,
    effects,
  }
}

function simpleTraitLines(
  traits: number,
  form: CatForm,
  makeLine: (traits: number) => string,
): string[] {
  const lines = [makeLine(traits)]
  if (
    (form.trait & TRAIT_TREASURE) &&
    (form.trait & TRAIT_NO_TREASURE) &&
    traits !== TRAIT_NO_TREASURE
  ) {
    const alt = makeLine(TRAIT_NO_TREASURE)
    if (alt !== lines[0]) lines.push(alt)
  }
  return lines
}

export function computeSimpleStats(options: {
  cat: Cat
  form: CatForm
  level?: number
  selectedAbilities?: Set<number>
  talentLevels?: number[] | null
  superTalentLevels?: number[] | null
  enableKaijin?: boolean
}): SimpleFormStats {
  const { cat, form, selectedAbilities = new Set<number>(), enableKaijin = false } = options
  const hasSuper = catHasSuperTalents(cat)
  const level = options.level ?? defaultSimpleLevel(form, hasSuper)
  const f = applyTalentSetup(cat, form, options.talentLevels, options.superTalentLevels)
  if (enableKaijin) f.ab[AB_KAIJIN] = null
  const filter = selectedAbilities
  f._baseLv = level
  f._plusLv = 0

  const hp = simpleTraitLines(TRAIT_ALL, f, traits =>
    numStr(floor(f.getthp({ traits, filter }))),
  )
  const atkTraits = filter.has(AB_ATKBASE) ? 0 : (TRAIT_ALL ^ TB_INFN)
  const atk = simpleTraitLines(atkTraits, f, traits =>
    formatAtk(f.gettatks({ traits, filter, mode: 'max', metal: false })),
  )
  const dps = simpleTraitLines(atkTraits, f, traits =>
    formatDPS(f.gettatks({ traits, filter, mode: 'expected', metal: false }), f.attackF as number),
  )
  const attackType = buildAttackType(f)
  const entries = buildAbilityEntries(f, 2)
  const { abilities, effects } = classifyAbilities(entries)

  let pre: string
  if (config.unit === 'F') {
    let text = numStr(f.pre as number)
    if (f.pre1) text += `/${numStr(f.pre1)}`
    if (f.pre2) text += `/${numStr(f.pre2)}`
    pre = `${text} F`
  } else {
    let text = numStr((f.pre as number) / 30)
    if (f.pre1) text += `/${numStr((f.pre1 as number) / 30)}`
    if (f.pre2) text += `/${numStr((f.pre2 as number) / 30)}`
    pre = `${text} 秒`
  }

  return {
    hp,
    atk,
    dps,
    kb: f.kb as number,
    speed: displaySpeed(f.speed as number),
    range: displayRange(f.range as number),
    attackF: numStrT(f.attackF as number),
    pre,
    backswing: numStrT(f.backswing as number),
    price: numStr((f.info.price as number) * 1.5),
    cd: cooldownLabel(f, selectedAbilities),
    tba: numStrT(f.tba as number),
    attackType: attackType.text,
    attackTypeIcons: attackType.icons,
    consecutiveAttack: formatConsecutiveAttack(f),
    traitIcons: buildTraitIcons(f),
    ranges: formatRangeCompact(f),
    immunity: buildImuItems(f),
    resists: buildResItems(f),
    abilities,
    effects,
  }
}

export function buildObtainRows(cat: Cat, maps?: Map<number, MapData>): ObtainRow[] {
  const rows: ObtainRow[] = []
  const pushObtain = (value: unknown, kind: 'obtain' | 'evolve') => {
    const label = kind === 'obtain' ? '取得方式' : '進化方式'
    const descs: string[] = kind === 'obtain'
      ? units_scheme.obtain_methods
      : units_scheme.evol_methods
    if (typeof value === 'number' || typeof value === 'string' || (Array.isArray(value) && value.length === 1)) {
      const text = typeof value === 'number' ? descs[value] : String(Array.isArray(value) ? value[0] : value)
      rows.push({ kind, label, text: text ?? '' })
      return
    }
    if (!Array.isArray(value) || value.length < 2) {
      rows.push({ kind, label, text: '' })
      return
    }
    const parts = String(descs[value[0] as number] ?? '').split('@')
    let link: ObtainRow['link']
    if (value.length === 2) {
      const ids = value[1] as number[]
      const map = maps?.get(ids[0] * 1000 + ids[1])
      link = {
        href: `/stage?s=${ids.join('-')}`,
        text: (map?.name || map?.nameJp || '？？？') as string,
      }
    } else {
      link = {
        href: `/gachas/${encodeURIComponent(String(value[2]))}`,
        text: String(value[1]),
      }
    }
    rows.push({ kind, label, text: parts[0] ?? '', link, tail: parts[1] ?? '' })
  }
  for (const obtn of (cat.obtn as unknown[]) ?? []) pushObtain(obtn, 'obtain')
  if (cat.evol !== undefined) pushObtain(cat.evol, 'evolve')
  return rows
}

export function buildCatVersion(cat: Cat): string | null {
  const x = cat.ver as number | undefined
  if (!x) return null
  const y = x % 100
  const z = floor(x / 10000)
  return `Ver ${z}.${floor((x - z * 10000) / 100)}.${y} 新增`
}

export function formatEvolutionMaterials(req: string | undefined): { count: string; image: string }[] {
  if (!req) return []
  return req.split('|').map(part => {
    const [count = '', id = '0'] = part.split('!')
    if (id !== '0') return { count: `×${count}`, image: `/img/r/${id}.png` }
    return { count, image: '/img/r/6.png' }
  })
}

export function buildCatCombos(catId: number, combos: Record<string, FormattedCombo[]> | null): CatComboRow[] {
  if (!combos) return []
  const rows: CatComboRow[] = []
  for (const list of Object.values(combos)) {
    for (const combo of list) {
      if (!combo.units.some(([id]) => id === catId)) continue
      rows.push({
        name: combo.name,
        desc: combo.desc,
        requirement: combo.requirement,
        category: combo.category,
        units: combo.units,
      })
    }
  }
  return rows
}

export function getTalentInfo(talent: { type: number; maxLv: number; data: ArrayLike<number> }): string[] | null {
  const { type, maxLv, data } = talent
  const range = (f = '%', start = 0): string[] => {
    const end = start + 1
    const inc = numStr((data[end] - data[start]) / (maxLv - 1))
    return [`${data[start]}${f}`, `${data[end]}${f}`, `${maxLv}`, `${inc}${f}`]
  }
  const snd = data[2] !== data[3]
  switch (type) {
    case 1:
      if (data[4] !== data[5]) return range('%', 4)
      if (snd) return range('F', 2)
      return range()
    case 2:
    case 3:
      return snd ? range('F', 2) : range()
    case 8:
      return range('%')
    case 10:
    case 11:
      return snd ? range('%', 2) : range()
    case 13:
      if (data[0] !== data[1]) return range('%')
      break
    case 15:
      return snd ? range('%', 2) : range()
    case 17:
      if (snd) return range('%', 2)
      // falls through
    case 18:
    case 19:
    case 20:
    case 21:
    case 22:
    case 30:
    case 31:
    case 32:
    case 27:
    case 24:
    case 52:
    case 54:
    case 58:
    case 61:
    case 67:
    case 70:
    case 71:
    case 72:
      return range()
    case 73:
      return range('#')
    case 25:
      return [numStr(data[0] * 1.5), numStr(data[1] * 1.5), String(maxLv), numStr(data[0] * 1.5)]
    case 26:
      return range('F')
    case 28:
      return range('')
    case 50:
      return snd ? range('%', 2) : range()
    case 51:
      return snd ? range('F', 2) : range()
    case 56:
      if (data[6] !== data[7]) return range('%', 6)
      if (data[4] !== data[5]) return range('%', 4)
      if (snd) return range('%', 2)
      return range()
    case 60:
      return snd ? range('F', 2) : range()
    case 62:
      return snd ? range('', 2) : range()
    case 65:
      if (data[6] !== data[7]) return range('%', 6)
      if (data[4] !== data[5]) return range('%', 4)
      return snd ? range('', 2) : range()
  }
  return null
}

export function buildTalentInfos(form: CatForm, isSuper = false): TalentInfoRow[] {
  const rows: TalentInfoRow[] = []
  for (const talent of form.forEachTalent(isSuper)) {
    rows.push({ name: talent.name as string, info: getTalentInfo(talent) })
  }
  return rows
}

export function buildTalentCostTable(form: CatForm, isSuper = false): TalentCostTable {
  const names: string[] = []
  const costs: number[] = []
  const maxLvs: number[] = []
  for (const talent of form.forEachTalent(isSuper)) {
    names.push(talent.name as string)
    costs.push(talent.cost as number)
    maxLvs.push(talent.maxLv as number)
  }
  const rows = []
  for (let lv = 1; lv <= 10; ++lv) {
    rows.push({
      lv,
      cells: costs.map((cost, j) => {
        const table = units_scheme.talents.costs[cost] as number[]
        return lv > maxLvs[j] ? null : table[lv - 1]
      }),
    })
  }
  const totals = costs.map((cost, i) => {
    const arr = units_scheme.talents.costs[cost] as number[]
    let sum = 0
    for (let j = 0; j < maxLvs[i]; ++j) sum += arr[j]
    return sum
  })
  return {
    names,
    costs,
    maxLvs,
    rows,
    totals,
    grandTotal: totals.reduce((a, b) => a + b, 0),
  }
}

export function computeTalentTotals(
  table: TalentCostTable,
  levels: number[],
): { totals: number[]; grandTotal: number } {
  const totals = table.costs.map((_, col) => {
    let sum = 0
    for (const row of table.rows) {
      if (row.lv <= (levels[col] ?? 0)) sum += row.cells[col] ?? 0
    }
    return sum
  })
  return { totals, grandTotal: totals.reduce((a, b) => a + b, 0) }
}

export function buildXpTable(cat: Cat): { headers: string[]; rows: string[][]; totals: string[][] } {
  const costs = new Uint32Array(60)
  for (let i = 0; i < costs.length; ++i) costs[i] = cat.getXpCost(i)
  const headers = Array.from({ length: 12 }, (_, i) => ((i & 1) ? 'XP' : '等級'))
  const rows: string[][] = []
  for (let i = 1; i <= 10; ++i) {
    const row: string[] = []
    for (let j = 0; j < 12; j += 2) {
      const idx = i + j * 5
      row.push(String(idx), numStr(costs[idx - 1]))
    }
    rows.push(row)
  }
  const sums: string[][] = [[], [], []]
  let totalSum = 0
  for (let group = 0; group < 6; ++group) {
    let sum = 0
    for (let i = group * 10; i < group * 10 + 10; ++i) sum += costs[i]
    totalSum += sum
    sums[0].push(`${group * 10}-${(group + 1) * 10}`, numStr(sum))
    sums[1].push('總和', numStr(totalSum))
  }
  return { headers, rows, totals: sums }
}

export function buildChartSeries(cat: Cat, form: CatForm, type: 0 | 1 | 2 | 3): ChartSeries {
  const maxLevel = cat.maxLevel as number
  if (type === 0) {
    const line = cat.lvCurve as number[]
    const points = []
    for (let i = 0; i <= floor(maxLevel / 10); ++i) {
      points.push({ x: (i * 10) || 1, y: line[i] ?? 0 })
    }
    return { title: '角色成長率圖表', yLabel: '成長百分比', points }
  }
  const points: { x: number; y: number }[] = []
  const info = form.info as Record<string, number>
  for (let level = 0; level <= maxLevel; level += 5) {
    const lv = level ? level : 1
    const mult = form.getLevelMulti(lv) as number
    let y: number
    if (type === 1) {
      y = floor(2.5 * Math.round(info.hp * mult))
    } else {
      const atk = floor(2.5 * Math.round((info.atk + info.atk1 + info.atk2) * mult))
      y = type === 2 ? atk : (atk * 30) / (form.attackF as number)
    }
    points.push({ x: lv, y })
  }
  return {
    title: '角色數值變化圖表',
    yLabel: ['體力', '攻擊力', 'DPS'][type - 1],
    points,
  }
}

export function applyTreasuresToEnv(treasures: number[]): void {
  const env = catEnv as unknown as { _treasures: number[] }
  env._treasures.length = 0
  Object.assign(env._treasures, treasures)
}

export function resetEnvOrbs(): void {
  catEnv.resetOrbs()
}

export function resetEnvOthers(): void {
  catEnv.resetOthers()
}

export function applyEnvRows(rows: { option: number; variant: number }[]): boolean {
  catEnv.resetOthers()
  let kaijin = false
  for (const row of rows) {
    const eff = ENV_VALUES[row.option]
    if (Array.isArray(eff)) {
      const value = eff[row.variant] ?? eff[0]
      if (typeof value === 'number') catEnv.addOther(row.option, value)
    } else if (typeof eff === 'number') {
      catEnv.setOthers(row.option, [eff])
    }
    kaijin ||= row.option === 16
  }
  return kaijin
}

export function applyOrbRows(rows: OrbRowState[]): void {
  catEnv.resetOrbs()
  for (const row of rows) {
    if (row.grade && row.effect) {
      const type = ORB_TYPES[row.effect - 1]
      if (type) catEnv.addOrb(type, row.grade)
    }
  }
}

export function orbSpriteStyle(sheet: 'attr' | 'eff' | 'gradle', selected: number): Record<string, string> | null {
  if (!selected) return null
  if (sheet === 'attr') {
    const idx = selected * 2 - 2
    return {
      backgroundImage: 'url(/img/i/o/orb_attr.png)',
      backgroundPosition: `-${ORB_COORDINATES1[idx]}px -${ORB_COORDINATES1[idx + 1]}px`,
    }
  }
  const idx = selected * 2 - 2
  const coords = ORB_COORDINATES2
  return {
    backgroundImage: `url(/img/i/o/orb_${sheet}.png)`,
    backgroundPosition: `-${coords[idx]}px -${coords[idx + 1]}px`,
  }
}

// Re-exported constants for the comparison/view layer without importing the
// legacy module a second time.
export { AB_DSHIELD }