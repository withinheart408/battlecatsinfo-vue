import { describe, expect, it } from 'vitest'
import { buildWarnings } from '@/lib/stageDetail'
import { escapeHtml, selectionFromMapTarget } from '@/lib/stageSearch'
import type { StageBundle } from '@/lib/stage'

describe('stage detail helpers', () => {
  it('builds warning lines from map and stage flags', () => {
    const b = { schemes: { resetModes: [], lmGrp: [] } } as unknown as StageBundle
    const lines = buildWarnings(
      { flags: 4 | 16, wait: 3, specialCond: '限定條件' } as never,
      { flags: 1 | 2 } as never,
      b,
      null,
    )
    expect(lines.map(line => line.text)).toEqual([
      '此地圖已不再使用',
      '開放深淵關卡',
      '成功挑戰冷卻時長：3',
      '※接關不可※',
      '※速攻不可（城堡盾）※',
      '限定條件',
    ])
  })

  it('selects map and stage target from legacy links', () => {
    const map = { id: 7, stages: [{ id: 70 }] }
    const b = {
      maps: [map],
      mapById: new Map([[7, map]]),
      stages: [{ id: 70 }],
      stageById: new Map([[70, { id: 70 }]]),
      categories: { official: [{ group: 7 }] },
      mapsByGroup: new Map([[7, [map]]]),
      stagesByMap: new Map([[7, [{ id: 7000 }]]]),
    } as unknown as StageBundle
    const selection = selectionFromMapTarget(b, 'official', 7, 0)
    expect(selection).toEqual({ m1: 0, m2: 0, m3: 0 })
    expect(selectionFromMapTarget(b, 'official', 999, 0)).toBeNull()
  })

  it('escapes markup in search snippets', () => {
    expect(escapeHtml('<b>a&b</b>')).toBe('&lt;b&gt;a&amp;b&lt;/b&gt;')
  })
})
