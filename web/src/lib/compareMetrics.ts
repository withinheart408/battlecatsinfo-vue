// Pure comparison metrics and ability/icon extraction for CompareView.vue.
import {
  displayRange,
  displaySpeed,
  floor,
  numStr,
  numStrT,
  numStrX,
  round,
} from '@/domain/generated/common.mjs'
import {
  AB_BAIL,
  AB_BSTHUNT,
  AB_CRIT,
  AB_EKILL,
  AB_EXPLOSION,
  AB_GOOD,
  AB_IMUATK,
  AB_KAIJIN,
  AB_MASSIVE,
  AB_MASSIVES,
  AB_MINIWAVE,
  AB_MINISURGE,
  AB_RESIST,
  AB_RESISTS,
  AB_SAGE,
  AB_SAVAGE,
  AB_STRENGTHEN,
  AB_SURGE,
  AB_WAVE,
  AB_WEAK,
  AB_WKILL,
  ATK_KB_REVENGE,
  ATK_LD,
  ATK_OMNI,
  ATK_RANGE,
  TB_DEMON,
  TB_INFN,
  TRAIT_ALL,
  units_scheme,
} from '@/domain/generated/unit.mjs'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'

export interface IconItem {
  icon: string
  name?: string
  text?: string
  abNo?: number
  super?: boolean
}

export interface BoostAbility {
  abNo: number
  name: string
}

export interface AbilityBoostStats {
  hp: number
  atk: number
  dps: number
  hpAbilities: BoostAbility[]
  atkAbilities: BoostAbility[]
}

export interface ResolvedEntry {
  key: string
  cat: Cat
  formIndex: number
  form: CatForm
  level: number
  traits: IconItem[]
  abilities: IconItem[]
  resists: IconItem[]
  immunes: IconItem[]
  talents: IconItem[]
  abilityBoost?: AbilityBoostStats
}

export interface ValueRow {
  group: string
  label: string
  numeric?: boolean
  raw?: (entry: ResolvedEntry) => number
  better?: 'max' | 'min'
  bestLabel?: string
  gapLabel?: string
  formatGap?: (diff: number) => string
  value: (entry: ResolvedEntry) => string
  /** Boosting abilities shown as in-game icons under the value (e.g. 善攻). */
  tagAbilities?: (entry: ResolvedEntry) => BoostAbility[]
  /** Secondary muted line under the value (e.g. 基本 12,800). */
  sub?: (entry: ResolvedEntry) => string
  /** Extra context appended to the delta tooltip. */
  describe?: (entry: ResolvedEntry) => string
}

export interface StatCell {
  best: boolean
  same: boolean
  width: number
  note: string
  title: string
}

interface AbilityDescription {
  abNo: number
  text: string
}

export function traitList(form: CatForm): IconItem[] {
  const mask = Number(form.trait) || 0
  if (!mask) return []
  const out: IconItem[] = []
  const names: string[] = units_scheme?.traits?.names ?? []
  let index = 0
  for (let bit = 1; bit <= TB_DEMON; bit <<= 1, index++) {
    if (!(mask & bit)) continue
    out.push({
      icon: `/img/i/e/${index}.png`,
      name: names[index] ?? `屬性 ${index + 1}`,
    })
  }
  return out
}

export function abilityList(form: CatForm): IconItem[] {
  try {
    const method = form.abilityDescriptions as
      | ((layout: number) => Iterable<AbilityDescription>)
      | undefined
    const entries = method ? method.call(form, 2) : []
    return [...entries].map(item => ({
      abNo: item.abNo,
      icon: `/img/i/a/${item.abNo}.png`,
      text: item.text,
    }))
  } catch {
    return []
  }
}

export function resistList(form: CatForm): IconItem[] {
  const res = form.res as Record<string, unknown> | undefined
  if (!res) return []
  const templates: string[] = units_scheme?.resists ?? []
  return Object.entries(res).map(([k, v]) => ({
    icon: `/img/i/r/${k}.png`,
    text: String(templates[Number(k)] ?? `抗性 #${k}`).replace('$', String(v)),
  }))
}

export function immuneList(form: CatForm): IconItem[] {
  const mask = Number(form.imu) || 0
  if (!mask) return []
  const names: string[] = units_scheme?.immunes ?? []
  const out: IconItem[] = []
  let index = 0
  for (let bit = 1; bit <= 2048; bit <<= 1, index++) {
    if (!(mask & bit)) continue
    out.push({ icon: `/img/i/m/${index}.png`, text: names[index] ?? `無效 #${index}` })
  }
  return out
}

export function talentList(cat: Cat): IconItem[] {
  const talents = cat?.talents as ArrayLike<number> | undefined
  if (!talents) return []
  const names: string[] = units_scheme?.talents?.names ?? []
  const out: IconItem[] = []
  for (let i = 1; i < 155 && talents[i]; i += 14) {
    const type = talents[i]
    out.push({
      icon: `/img/i/t/${type}.png`,
      name: names[type] ?? `本能 #${type}`,
      super: talents[i + 13] === 1,
    })
  }
  return out
}

export function formatPre(form: CatForm, unitMode: string): string {
  const unit = unitMode === 'F' ? ' F' : ' 秒'
  if (form.pre1) {
    let text = `①${numStrX(form.pre)}②${numStrX(form.pre1)}`
    if (form.pre2) text += `③${numStrX(form.pre2)}`
    return `${text}${unit}`
  }
  return form.pre ? `${numStrX(form.pre)}${unit}` : '—'
}

export function formatRange(form: CatForm): string {
  let text = displayRange(form.range)
  const lds = form.lds as number[] | undefined
  const ldr = form.ldr as number[] | undefined
  if (lds && lds.length) {
    const parts: string[] = []
    for (let i = 0; i < lds.length; i++) {
      const a = lds[i] + (ldr?.[i] ?? 0)
      const b = lds[i]
      const lo = Math.min(a, b)
      const hi = Math.max(a, b)
      parts.push(`${'①②③'[i] ?? ''}${displayRange(lo)}~${displayRange(hi)}`)
    }
    if (parts.length) text += `（${parts.join(' ')}）`
  }
  return text
}

export function formatAtkType(form: CatForm): string {
  const type = Number(form.atkType) || 0
  const parts: string[] = []
  if (type & ATK_OMNI) parts.push('全方位')
  else if (type & ATK_LD) parts.push('遠方')
  parts.push(type & ATK_RANGE ? '範圍攻擊' : '單體攻擊')
  if (type & ATK_KB_REVENGE) parts.push('擊退反擊')
  return parts.join('・')
}

const TRAIT_SLAYER_ABILITIES = [AB_BSTHUNT, AB_BAIL, AB_SAGE, AB_KAIJIN] as const

/** Abilities that CatForm.getthp reacts to. */
const HP_BOOST_ABILITIES = [
  AB_BSTHUNT,
  AB_BAIL,
  AB_SAGE,
  AB_KAIJIN,
  AB_WKILL,
  AB_EKILL,
  AB_GOOD,
  AB_RESIST,
  AB_RESISTS,
  AB_IMUATK,
  AB_WEAK,
] as const

/** Abilities that CatForm.gettatks reacts to (塔/善於攻城 is a separate base-only case). */
const ATK_BOOST_ABILITIES = [
  AB_BSTHUNT,
  AB_BAIL,
  AB_SAGE,
  AB_KAIJIN,
  AB_WKILL,
  AB_EKILL,
  AB_GOOD,
  AB_MASSIVE,
  AB_MASSIVES,
  AB_STRENGTHEN,
  AB_CRIT,
  AB_WAVE,
  AB_MINIWAVE,
  AB_SURGE,
  AB_MINISURGE,
  AB_EXPLOSION,
  AB_SAVAGE,
] as const

const BOOST_ABILITY_IDS = [...new Set([...HP_BOOST_ABILITIES, ...ATK_BOOST_ABILITIES])]

function abilityShortName(abNo: number): string {
  const names = units_scheme?.abilities?.short_names as Record<string, string> | undefined
  return names?.[String(abNo)] ?? `能力 ${abNo}`
}

function hasAbility(form: CatForm, abNo: number): boolean {
  return Boolean(form.ab && Object.hasOwn(form.ab, abNo))
}

/** Strong/Resist/Massive and dodge/weaken only trigger when the cat targets a trait. */
function hasTargetTrait(form: CatForm): boolean {
  return Boolean(Number(form.trait) || 0)
}

function activeSlayer(form: CatForm): number | undefined {
  return TRAIT_SLAYER_ABILITIES.find(abNo => hasAbility(form, abNo))
}

function boostAbility(abNo: number): BoostAbility {
  return { abNo, name: abilityShortName(abNo) }
}

/** Ability ids that actually affect HP (mirrors CatForm.getthp). */
function hpBoostIds(form: CatForm): number[] {
  if (hasAbility(form, AB_WKILL)) return [AB_WKILL]
  if (hasAbility(form, AB_EKILL)) return [AB_EKILL]
  const ids: number[] = []
  if (hasTargetTrait(form)) {
    if (hasAbility(form, AB_RESIST)) ids.push(AB_RESIST)
    else if (hasAbility(form, AB_RESISTS)) ids.push(AB_RESISTS)
    else if (hasAbility(form, AB_GOOD)) ids.push(AB_GOOD)
    if (hasAbility(form, AB_IMUATK)) ids.push(AB_IMUATK)
    if (hasAbility(form, AB_WEAK)) ids.push(AB_WEAK)
  }
  const slayer = activeSlayer(form)
  if (slayer !== undefined) ids.push(slayer)
  return ids
}

/** Ability ids that actually affect attack/DPS (mirrors CatForm.gettatks). */
function atkBoostIds(form: CatForm): number[] {
  const ids: number[] = []
  const slayer = activeSlayer(form)
  if (slayer !== undefined) ids.push(slayer)
  if (hasAbility(form, AB_EKILL)) ids.push(AB_EKILL)
  else if (hasAbility(form, AB_WKILL)) ids.push(AB_WKILL)
  else if (hasTargetTrait(form)) {
    if (hasAbility(form, AB_MASSIVE)) ids.push(AB_MASSIVE)
    else if (hasAbility(form, AB_MASSIVES)) ids.push(AB_MASSIVES)
    else if (hasAbility(form, AB_GOOD)) ids.push(AB_GOOD)
  }
  if (hasAbility(form, AB_STRENGTHEN)) ids.push(AB_STRENGTHEN)
  if (hasAbility(form, AB_CRIT)) ids.push(AB_CRIT)
  if (hasAbility(form, AB_WAVE)) ids.push(AB_WAVE)
  else if (hasAbility(form, AB_MINIWAVE)) ids.push(AB_MINIWAVE)
  if (hasAbility(form, AB_SURGE)) ids.push(AB_SURGE)
  else if (hasAbility(form, AB_MINISURGE)) ids.push(AB_MINISURGE)
  if (hasAbility(form, AB_EXPLOSION)) ids.push(AB_EXPLOSION)
  if (hasAbility(form, AB_SAVAGE)) ids.push(AB_SAVAGE)
  return ids
}

/**
 * Combat stats with this cat's relevant abilities applied: trait-boosted
 * HP/attack/DPS (assuming the enemy matches the targeted traits) plus wave,
 * surge, explosion, critical, savage and strengthen effects. Attack uses the
 * max roll; DPS uses the expected roll (with trigger chances). Conditional
 * strengthen is counted at full boost, matching the domain calculator.
 */
export function computeAbilityBoost(form: CatForm): AbilityBoostStats {
  const baseHp = Number(form.hp) || 0
  const baseAtk = Number(form.atkm) || 0
  const baseDps = Number(form.dps) || 0
  const hpAbilities = hpBoostIds(form).map(boostAbility)
  const atkAbilities = atkBoostIds(form).map(boostAbility)
  if (!hpAbilities.length && !atkAbilities.length) {
    return {
      hp: floor(baseHp),
      atk: floor(baseAtk),
      dps: floor(baseDps),
      hpAbilities: [],
      atkAbilities: [],
    }
  }

  const filter = new Set<number>()
  for (const abNo of BOOST_ABILITY_IDS) {
    if (hasAbility(form, abNo)) filter.add(abNo)
  }

  let hp = baseHp
  let atk = baseAtk
  let dps = baseDps
  try {
    if (hpAbilities.length) hp = form.getthp({ traits: TRAIT_ALL, filter })
    const attackF = Number(form.attackF) || 0
    if (atkAbilities.length) {
      const traits = TRAIT_ALL ^ TB_INFN
      const maxAtks = form.gettatks({ traits, filter, mode: 'max', metal: false }) as number[]
      atk = maxAtks.reduce((sum: number, x: number) => sum + floor(x), 0)
      if (attackF > 0) {
        const expectedAtks = form.gettatks({ traits, filter, mode: 'expected', metal: false }) as number[]
        dps = (30 * expectedAtks.reduce((sum: number, x: number) => sum + floor(x), 0)) / attackF
      }
    }
  } catch {
    // Fall back to base values if a malformed form cannot be calculated.
    hp = baseHp
    atk = baseAtk
    dps = baseDps
  }

  return {
    hp: floor(hp),
    atk: floor(atk),
    dps: floor(dps),
    hpAbilities,
    atkAbilities,
  }
}

export function abilityBoostOf(entry: ResolvedEntry): AbilityBoostStats {
  return entry.abilityBoost ?? computeAbilityBoost(entry.form)
}

export function buildValueRows(unitMode: string): ValueRow[] {
  return [
    {
      group: '基本數值',
      label: 'HP',
      numeric: true,
      raw: e => abilityBoostOf(e).hp,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(abilityBoostOf(e).hp),
      tagAbilities: e => abilityBoostOf(e).hpAbilities,
      sub: e =>
        abilityBoostOf(e).hpAbilities.length ? `基本 ${numStr(e.form.hp)}` : '',
      describe: e => {
        const boost = abilityBoostOf(e)
        const names = boost.hpAbilities.map(ability => ability.name).join('・')
        return boost.hpAbilities.length
          ? `${names}；基本 ${numStr(e.form.hp)}`
          : '無能力加成，同基本值'
      },
    },
    {
      group: '基本數值',
      label: '攻擊力',
      numeric: true,
      raw: e => abilityBoostOf(e).atk,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(abilityBoostOf(e).atk),
      tagAbilities: e => abilityBoostOf(e).atkAbilities,
      sub: e =>
        abilityBoostOf(e).atkAbilities.length ? `基本 ${numStr(e.form.atkm)}` : '',
      describe: e => {
        const boost = abilityBoostOf(e)
        const names = boost.atkAbilities.map(ability => ability.name).join('・')
        return boost.atkAbilities.length
          ? `${names}；基本 ${numStr(e.form.atkm)}`
          : '無能力加成，同基本值'
      },
    },
    {
      group: '基本數值',
      label: 'DPS',
      numeric: true,
      raw: e => abilityBoostOf(e).dps,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => String(abilityBoostOf(e).dps),
      tagAbilities: e => abilityBoostOf(e).atkAbilities,
      sub: e =>
        abilityBoostOf(e).atkAbilities.length ? `基本 ${String(floor(e.form.dps))}` : '',
      describe: e => {
        const boost = abilityBoostOf(e)
        const names = boost.atkAbilities.map(ability => ability.name).join('・')
        return boost.atkAbilities.length
          ? `${names}；基本 ${String(floor(e.form.dps))}`
          : '無能力加成，同基本值'
      },
    },
    {
      group: '基本數值',
      label: 'KB',
      numeric: true,
      raw: e => Number(e.form.kb) || 0,
      better: 'max',
      bestLabel: '最多',
      gapLabel: '少',
      formatGap: d => String(round(d)),
      value: e => String(e.form.kb),
    },
    {
      group: '基本數值',
      label: '射程',
      numeric: true,
      raw: e => Number(e.form.range) || 0,
      better: 'max',
      bestLabel: '最遠',
      gapLabel: '短',
      formatGap: d => displayRange(d),
      value: e => formatRange(e.form),
    },
    {
      group: '基本數值',
      label: '跑速',
      numeric: true,
      raw: e => Number(e.form.speed) || 0,
      better: 'max',
      bestLabel: '最快',
      gapLabel: '慢',
      formatGap: d => displaySpeed(d),
      value: e => displaySpeed(e.form.speed),
    },
    {
      group: '戰鬥參數',
      label: '攻擊週期',
      numeric: true,
      raw: e => Number(e.form.attackF) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => numStrT(e.form.attackF),
    },
    {
      group: '戰鬥參數',
      label: '出招前搖',
      numeric: true,
      raw: e => Number(e.form.pre) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => formatPre(e.form, unitMode),
    },
    {
      group: '戰鬥參數',
      label: '生產時間',
      numeric: true,
      raw: e => Number(e.form.cd) || 0,
      better: 'min',
      bestLabel: '最短',
      gapLabel: '慢',
      formatGap: d => numStrT(d),
      value: e => numStrT(e.form.cd),
    },
    {
      group: '戰鬥參數',
      label: '價格',
      numeric: true,
      raw: e => Number(e.form.price) || 0,
      better: 'min',
      bestLabel: '最低',
      gapLabel: '貴',
      formatGap: d => `${numStr(d)} 元`,
      value: e => `${numStr(e.form.price)} 元`,
    },
    { group: '戰鬥參數', label: '攻擊類型', value: e => formatAtkType(e.form) },
  ]
}

function formatPct(pct: number): string {
  if (pct >= 10) return String(Math.round(pct))
  if (pct >= 1) return String(round(pct, 1))
  return String(round(pct, 2))
}

export function computeStatMap(
  entries: ResolvedEntry[],
  rows: ValueRow[],
): Map<string, Map<string, StatCell>> {
  const map = new Map<string, Map<string, StatCell>>()
  if (entries.length < 2) return map
  for (const row of rows) {
    if (!row.numeric || !row.raw) continue
    const values = entries.map(entry => {
      const raw = row.raw!(entry)
      return Number.isFinite(raw) && raw > 0 ? raw : 0
    })
    const positive = values.filter(value => value > 0)
    const max = positive.length ? Math.max(...positive) : 0
    const min = positive.length ? Math.min(...positive) : 0
    const same = values.every(value => value === values[0])
    const mode = row.better ?? 'max'
    const bestValue = mode === 'max' ? max : min
    const cells = new Map<string, StatCell>()
    entries.forEach((entry, index) => {
      const value = values[index]
      const bestLabel = row.bestLabel ?? (mode === 'max' ? '最高' : '最低')
      if (!same && mode === 'min' && value <= 0) {
        cells.set(entry.key, {
          best: false,
          same: false,
          width: 0,
          note: '—',
          title: `${row.label}：${row.value(entry)}（無有效數值）`,
        })
        return
      }
      const isBest = !same && value === bestValue
      const diff = same ? 0 : mode === 'max' ? bestValue - value : value - bestValue
      const pct = same || bestValue <= 0 ? 0 : (diff / bestValue) * 100
      let ratio: number
      if (same) ratio = 1
      else if (mode === 'max') ratio = bestValue > 0 ? value / bestValue : 0
      else ratio = value > 0 ? bestValue / value : 0
      const width = same ? 100 : value > 0 ? Math.min(100, Math.max(3, ratio * 100)) : 0
      const gapText = row.formatGap ? row.formatGap(diff) : String(round(diff))
      const bestEntry = entries[values.indexOf(bestValue)]
      const detail = row.describe?.(entry)
      const valueText = `${row.value(entry)}${detail ? `（${detail}）` : ''}`
      const bestValueText = `${row.value(bestEntry)}${row.describe ? `（${row.describe(bestEntry)}）` : ''}`
      const note = same
        ? '相同'
        : isBest
          ? bestLabel
          : `${row.gapLabel ?? (mode === 'max' ? '少' : '多')} ${gapText}`
      const sign = mode === 'max' ? '−' : '+'
      cells.set(entry.key, {
        best: isBest,
        same,
        width: round(width, 1),
        note,
        title: same
          ? `${row.label}：${valueText}（相同）`
          : isBest
            ? `${row.label}：${valueText}（${bestLabel}）`
            : `${row.label}：${valueText}；與最佳 ${bestValueText} 相差 ${gapText}（${sign}${formatPct(pct)}%）`,
      })
    })
    map.set(`${row.group}|${row.label}`, cells)
  }
  return map
}