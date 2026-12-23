import { describe, expect, it } from 'vitest'
import { loadAllCats } from '@/domain/generated/unit.mjs'
import {
  buildValueRows,
  computeStatMap,
  computeTraitBoost,
  formatAtkType,
  formatPre,
  formatRange,
  traitBoostOf,
  type ResolvedEntry,
} from '@/lib/compareMetrics'

function entry(key: string, form: Record<string, unknown>): ResolvedEntry {
  return { key, form } as unknown as ResolvedEntry
}

describe('compare metrics', () => {
  it('formats attack pre-delay and multi-stage range', () => {
    expect(formatPre({ pre: 30 } as never, 'F')).toBe('1 F')
    const multi = formatPre({ pre: 30, pre1: 60, pre2: 90 } as never, 's')
    expect(multi).toContain('①')
    expect(multi).toContain('③')
    expect(formatRange({ range: 250 } as never)).toBe('250')
    expect(formatRange({ range: 250, lds: [100, 200], ldr: [50, 100] } as never)).toContain('①')
    expect(formatAtkType({ atkType: 1 } as never)).toContain('單體攻擊')
  })

  it('marks best values, gaps and ties for numeric rows', () => {
    const rows = buildValueRows('F')
    const hp = rows.find(row => row.label === 'HP')!
    const entries = [entry('a', { hp: 2000 }), entry('b', { hp: 1000 }), entry('c', { hp: 0 })]
    const cells = computeStatMap(entries, [hp]).get('基本數值|HP')!
    expect(cells.get('a')?.best).toBe(true)
    expect(cells.get('a')?.note).toBe('最高')
    expect(cells.get('b')?.best).toBe(false)
    expect(cells.get('b')?.note).toBe('少 1,000')
    expect(cells.get('b')?.width).toBe(50)
    expect(cells.get('c')?.width).toBe(0)
  })

  it('treats identical values as ties and skips single-entry comparisons', () => {
    const rows = buildValueRows('F')
    const dps = rows.find(row => row.label === 'DPS')!
    const tied = [entry('a', { dps: 100 }), entry('b', { dps: 100 })]
    const cells = computeStatMap(tied, [dps]).get('基本數值|DPS')!
    expect(cells.get('a')).toMatchObject({ best: false, same: true, width: 100, note: '相同' })
    expect(computeStatMap([tied[0]], [dps]).size).toBe(0)
  })

  it('computes trait-boosted HP, attack and DPS for matching abilities', async () => {
    const cats = await loadAllCats()
    const dark = cats[2]
    const form = dark.forms[2].clone()
    form.level = 60
    const boost = computeTraitBoost(form)
    expect(boost.hpLabels).toEqual(['善攻'])
    expect(boost.atkLabels).toEqual(['善攻'])
    expect(boost.hp).toBeGreaterThan(form.hp)
    expect(boost.atk).toBeGreaterThan(form.atkm)
    expect(boost.dps).toBeGreaterThan(Math.round(form.dps))
    expect(boost.hp).toBe(Math.floor(form.getthp()))
    expect(boost.atk).toBe(Math.floor(form.gettatks().reduce((a: number, b: number) => a + b, 0)))

    const tank = cats[283]
    const tankForm = tank.forms[0].clone()
    tankForm.level = 60
    const tankBoost = computeTraitBoost(tankForm)
    expect(tankBoost.hpLabels).toEqual(['耐打'])
    expect(tankBoost.atkLabels).toEqual(['大傷'])
    expect(tankBoost.hp).toBeGreaterThan(tankForm.hp)
    expect(tankBoost.atk).toBeGreaterThan(tankForm.atkm)
    expect(tankBoost.dps).toBeGreaterThan(Math.round(tankForm.dps))

    const plain = cats[0].forms[0].clone()
    plain.level = 60
    expect(computeTraitBoost(plain)).toMatchObject({
      hp: plain.hp,
      atk: plain.atkm,
      dps: Math.round(plain.dps),
      hpLabels: [],
      atkLabels: [],
    })
  })

  it('exposes trait-boosted rows with tags and explanations', async () => {
    const cats = await loadAllCats()
    const dark = cats[2].forms[2].clone()
    dark.level = 60
    const tank = cats[283].forms[0].clone()
    tank.level = 60
    const entries = [
      { key: 'a', form: dark, traitBoost: computeTraitBoost(dark) },
      { key: 'b', form: tank, traitBoost: computeTraitBoost(tank) },
    ] as unknown as ResolvedEntry[]
    const rows = buildValueRows('S')
    const hp = rows.find(row => row.label === '對屬 HP')!
    const atk = rows.find(row => row.label === '對屬攻擊力')!
    expect(rows.filter(row => row.group === '對屬數值').map(row => row.label)).toEqual([
      '對屬 HP',
      '對屬攻擊力',
      '對屬 DPS',
    ])
    expect(hp.tag?.(entries[0])).toBe('善攻')
    expect(hp.tag?.(entries[1])).toBe('耐打')
    expect(atk.tag?.(entries[1])).toBe('大傷')
    expect(hp.describe?.(entries[1])).toContain('耐打')
    expect(hp.describe?.(entries[1])).toContain('基本')
    expect(traitBoostOf(entries[0])).toBe(entries[0].traitBoost)
    const cells = computeStatMap(entries, [hp]).get('對屬數值|對屬 HP')!
    expect(cells.get('a')?.best || cells.get('b')?.best).toBe(true)
    expect(cells.get('a')?.title).toContain('善攻')
  })
})
