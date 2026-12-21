import { describe, expect, it } from 'vitest'
import {
  buildValueRows,
  computeStatMap,
  formatAtkType,
  formatPre,
  formatRange,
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
})
