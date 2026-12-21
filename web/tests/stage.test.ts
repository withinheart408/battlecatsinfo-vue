import { describe, expect, it } from 'vitest'
import {
  StageLimit,
  fixStar,
  formatStageTime,
  fromV,
  parseCondition,
  parseEnemyLines,
  parseExStage,
  stageQueryFromIds,
  type MapData,
  type StageCategory,
  type StageData,
} from '@/lib/stage'

const stage = (over: Partial<StageData> = {}): StageData => ({
  id: 1001,
  xp: 100,
  hp: 1000,
  energy: 50,
  len: 400,
  rand: 0,
  max: 10,
  minSpawn: 0,
  bg: 0,
  enemyLines: '2s,10,0,30,60,50,,2s,0',
  ...over,
})

describe('stage helpers', () => {
  it('fixStar clamps to 1..4 and fromV decodes legacy view ids', () => {
    expect(fixStar('2')).toBe(2)
    expect(fixStar('9')).toBe(1)
    expect(fixStar(undefined)).toBe(1)
    expect(fromV(0)).toBe(0)
    expect(fromV(11)).toBe(7)
    expect(fromV(34)).toBe(16)
    expect(fromV(999)).toBe(1)
  })

  it('parseEnemyLines handles multipliers, tower hp and times', () => {
    const names: (string | undefined)[] = []
    names[parseInt('2s', 36)] = 'dog'
    const { rows } = parseEnemyLines(stage(), names, 0, 200)
    expect(rows).toHaveLength(1)
    const row = rows[0]!
    expect(row.name).toBe('dog')
    expect(row.count).toBe('10')
    expect(row.first).toBe('0')
    expect(row.second).toBe('30')
    expect(row.secondEnd).toBe('60')
    expect(row.tower).toBe('50%')
    expect(row.stageMult).toBe(100)
    expect(row.hpMs).toBe('200%')
    expect(row.atkMs).toBe('200%')
    expect(row.bossSuffix).toBe('')
  })

  it('parseEnemyLines flags tower enemies without crown multiplier', () => {
    const s = stage({ enemyLines: '2s,5,0,,,300,02,z,0' })
    const { rows } = parseEnemyLines(s, [], 5, 300)
    const row = rows[0]!
    expect(row.name).toBe('?')
    expect(row.count).toBe('5')
    expect(row.towerIsRawHp).toBe(true)
    expect(row.tower).toBe('300')
    expect(row.noStageMag).toBe(true)
    expect(row.bossSuffix).toContain('（敵塔）')
    expect(row.atkMs).toBe('35%')
  })

  it('formatStageTime converts frames to seconds when enabled', () => {
    expect(formatStageTime('90', false)).toBe('90')
    expect(formatStageTime('90', true)).toBe('3s')
  })

  it('parseCondition resolves map, stage and list conditions', () => {
    expect(parseCondition(100001, {})).toEqual({ kind: 'map', prefix: '通過', mapId: 1 })
    expect(parseCondition(1, { 1: '限定條件' })).toEqual({ kind: 'text', text: '限定條件' })
    expect(parseCondition(2, { 2: { condition: 100002, stage: 3 } })).toMatchObject({
      kind: 'map',
      mapId: 2,
      linkStageIndex: 3,
      suffix: '第4關',
    })
    const list = parseCondition(3, { 3: { condition: [100001, -100002] } })
    expect(list.kind).toBe('list')
    if (list.kind === 'list') {
      expect(list.parts).toHaveLength(2)
      expect(list.parts[0]!.prefix).toBe('玩過')
      expect(list.parts[1]!.op).toBe('或')
    }
  })

  it('parseExStage handles range and table formats', () => {
    const special = parseExStage('100,1,2,4')
    expect(special.kind).toBe('special')
    expect(special.text).toContain('必定出現')
    expect(special.stageIds).toEqual([4001002, 4001003, 4001004])

    const table = parseExStage('$1001,1002|50,50')
    expect(table.kind).toBe('table')
    expect(table.rows?.[0]?.stageId).toBe(parseInt('1001', 36))
    expect(table.rows?.[1]?.chance).toBe('50')
  })

  it('StageLimit merges star/stage filters', () => {
    const lmGrp = { 0: [0, [1, 2]] } as unknown as Record<string, [number, number[]]>
    const lim = new StageLimit()
    lim.combine(new StageLimit([0, -1, 3, 5, 0, 0, 300, 0], lmGrp))
    lim.combine(new StageLimit([-1, -1, 1, 8, 1, 0, 0, 0], lmGrp))
    expect(lim.rare).toBe(3 & 1)
    expect(lim.num).toBe(5)
    expect(lim.line).toBe(1)
    expect(lim.max).toBe(300)
  })

  it('stageQueryFromIds builds default-view selectors', () => {
    const categories: StageCategory[] = [
      { name: 'A', group: 1 },
      { name: 'B', maps: [2001, 2002] },
    ]
    const maps: MapData[] = [
      { id: 1001 },
      { id: 1002 },
      { id: 2001 },
      { id: 2002 },
    ]
    expect(stageQueryFromIds(categories, new Map(), maps, 1002010, false)).toBe('0-1-10')
    expect(stageQueryFromIds(categories, new Map(), maps, 2002, true)).toBe('1-1')
  })
})