// Pure comparison metrics and ability/icon extraction for CompareView.vue.
import {
  displayRange,
  displaySpeed,
  numStr,
  numStrT,
  numStrX,
  round,
} from '@/domain/generated/common.mjs'
import {
  ATK_KB_REVENGE,
  ATK_LD,
  ATK_OMNI,
  ATK_RANGE,
  TB_DEMON,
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

export function buildValueRows(unitMode: string): ValueRow[] {
  return [
    {
      group: '基本數值',
      label: 'HP',
      numeric: true,
      raw: e => Number(e.form.hp) || 0,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(e.form.hp),
    },
    {
      group: '基本數值',
      label: '攻擊力',
      numeric: true,
      raw: e => Number(e.form.atkm) || 0,
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => numStr(e.form.atkm),
    },
    {
      group: '基本數值',
      label: 'DPS',
      numeric: true,
      raw: e => round(e.form.dps),
      better: 'max',
      bestLabel: '最高',
      gapLabel: '少',
      formatGap: d => numStr(d),
      value: e => String(round(e.form.dps)),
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
          ? `${row.label}：${row.value(entry)}（相同）`
          : isBest
            ? `${row.label}：${row.value(entry)}（${bestLabel}）`
            : `${row.label}：${row.value(entry)}；與最佳 ${row.value(bestEntry)} 相差 ${gapText}（${sign}${formatPct(pct)}%）`,
      })
    })
    map.set(`${row.group}|${row.label}`, cells)
  }
  return map
}