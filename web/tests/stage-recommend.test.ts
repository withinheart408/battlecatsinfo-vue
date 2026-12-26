import { beforeAll, describe, expect, it } from 'vitest'
import {
  AB_BSTHUNT,
  AB_STOP,
  IMU_STOP,
  TB_BEAST,
  TB_RED,
  loadAllCats,
  loadAllEnemies,
  type Cat,
  type Enemy,
} from '@/domain/generated/unit.mjs'
import { StageLimit } from '@/lib/stage'
import {
  MIN_RECOMMEND_DPS,
  isControlSpecialist,
  recommendStageCats,
  type StageEnemyRef,
} from '@/lib/stageRecommend'

let cats: Cat[] = []
let enemyList: Enemy[] = []
let enemyById = new Map<number, Enemy>()
let stageRaw: Record<string, { enemyLines?: string }> = {}

beforeAll(async () => {
  cats = await loadAllCats()
  enemyList = await loadAllEnemies()
  enemyById = new Map(enemyList.map(enemy => [enemy.id as number, enemy]))
  const response = await fetch('/data/stage.json')
  stageRaw = (await response.json()) as Record<string, { enemyLines?: string }>
})

function stageEnemiesFor(stageId: number): StageEnemyRef[] {
  const stage = stageRaw[String(stageId)]
  if (!stage?.enemyLines) return []
  return stage.enemyLines
    .split('|')
    .filter(Boolean)
    .map(line => {
      const parts = line.split(',')
      const flags = parts[6] ?? ''
      const boss = flags[0] === '1' || flags[0] === '2'
      return {
        enemyId: parseInt(parts[0]!, 36),
        count: parts[1] || '無限',
        boss,
        shockwave: flags[0] === '2',
      }
    })
}

describe('stage cat recommendations', () => {
  it('promotes colossus slayers on a super-life-form stage', () => {
    const result = recommendStageCats({
      cats,
      enemies: enemyById,
      stageEnemies: stageEnemiesFor(1322008),
    })
    expect(result.items.length).toBe(12)
    expect(result.items[0]!.score).toBe(100)
    expect(result.items.map(item => item.score)).toEqual(
      [...result.items.map(item => item.score)].sort((a, b) => b - a),
    )
    expect(result.profile.traits.some(trait => trait.name === '超生命體')).toBe(true)
    expect(result.items.slice(0, 6).some(item => item.reasons.includes('超生命體特效'))).toBe(true)
    expect(result.items[0]!.stats.dps).toBeGreaterThan(0)
    expect(result.items[0]!.level).toBeLessThanOrEqual(60)
  })

  it('surfaces crit or metal killer cats against metal enemies', () => {
    const result = recommendStageCats({
      cats,
      enemies: enemyById,
      stageEnemies: stageEnemiesFor(10000),
    })
    expect(result.items.length).toBeGreaterThan(0)
    expect(result.profile.traits.some(trait => trait.name === '鋼鐵敵人')).toBe(true)
    const topReasons = result.items.slice(0, 3).flatMap(item => item.reasons)
    expect(topReasons.some(reason => reason === '鋼鐵殺手' || reason === '暴擊')).toBe(true)
  })

  it('applies stage rarity and cost restrictions', () => {
    const rarityLimit = new StageLimit([-1, -1, 1 << 1, 0, 0, 0, 0, 0])
    const exOnly = recommendStageCats({
      cats,
      enemies: enemyById,
      stageEnemies: stageEnemiesFor(10000),
      limit: rarityLimit,
    })
    expect(exOnly.items.length).toBeGreaterThan(0)
    expect(exOnly.items.every(item => item.cat.rarity === 1)).toBe(true)

    const costLimit = new StageLimit([-1, -1, 0, 0, 0, 0, 150, 0])
    const cheap = recommendStageCats({
      cats,
      enemies: enemyById,
      stageEnemies: stageEnemiesFor(10000),
      limit: costLimit,
    })
    expect(cheap.items.length).toBeGreaterThan(0)
    expect(cheap.items.every(item => item.stats.price <= 150)).toBe(true)
  })

  it('gives a special slayer credit against its own enemy trait', () => {
    const beast = enemyList.find(enemy => (Number(enemy.trait) || 0) & TB_BEAST)!
    const slayer = cats.find(cat => {
      const form = cat.forms[cat.forms.length - 1]
      if (!form?.ab || !Object.hasOwn(form.ab, AB_BSTHUNT)) return false
      const leveled = form.clone()
      leveled.level = Math.min(60, Math.max(1, Number(cat.maxLevel) || 60))
      return Number(leveled.dps) >= MIN_RECOMMEND_DPS
    })!
    const result = recommendStageCats({
      cats: [slayer],
      enemies: new Map([[beast.id as number, beast]]),
      stageEnemies: [{ enemyId: beast.id as number }],
    })
    expect(result.items).toHaveLength(1)
    expect(result.items[0]!.reasons).toContain('超獸特效')
    expect(result.items[0]!.score).toBe(100)
  })

  it('ignores crowd control when the enemy is immune to it', () => {
    const controller = cats.find(cat => {
      const form = cat.forms[cat.forms.length - 1]
      return Boolean(form && (Number(form.trait) || 0) & TB_RED && form.ab && Object.hasOwn(form.ab, AB_STOP))
    })!
    const baseEnemy = { trait: TB_RED, ab: {}, imu: 0, range: 100 } as unknown as Enemy
    const immuneEnemy = { trait: TB_RED, ab: {}, imu: IMU_STOP, range: 100 } as unknown as Enemy
    const open = recommendStageCats({
      cats: [controller],
      enemies: new Map([[1, baseEnemy]]),
      stageEnemies: [{ enemyId: 1 }],
    })
    const immune = recommendStageCats({
      cats: [controller],
      enemies: new Map([[1, immuneEnemy]]),
      stageEnemies: [{ enemyId: 1 }],
    })
    expect(open.items[0]!.reasons).toContain('停止控場')
    expect(immune.items[0]!.reasons).not.toContain('停止控場')
  })

  it('filters out low-DPS cats even when their matchup is strong', () => {
    // 14001001 used to put 舞獅貓 (DPS 2,588) at #1 via 超獸特效 and red/white targeting.
    const result = recommendStageCats({
      cats,
      enemies: enemyById,
      stageEnemies: stageEnemiesFor(14001001),
    })
    expect(result.items.length).toBeGreaterThan(0)
    expect(
      result.items.every(item => item.stats.dps >= MIN_RECOMMEND_DPS || isControlSpecialist(item.form)),
    ).toBe(true)
    expect(result.items.some(item => item.catId === 730)).toBe(false)
    // The top pick still has both a solid matchup and meaningful DPS.
    expect(result.items[0]!.stats.dps).toBeGreaterThanOrEqual(6000)
  })

  it('keeps dedicated control cats even when their DPS is below the floor', () => {
    const controller = cats.find(cat => {
      const raw = cat.forms[cat.forms.length - 1]
      if (!raw) return false
      const form = raw.clone()
      form.level = Math.min(60, Math.max(1, Number(cat.maxLevel) || 60))
      return (
        Number(form.dps) < MIN_RECOMMEND_DPS &&
        (Number(form.trait) & TB_RED) !== 0 &&
        isControlSpecialist(form)
      )
    })!
    expect(controller).toBeTruthy()
    const redEnemy = { trait: TB_RED, ab: {}, imu: 0, range: 100 } as unknown as Enemy
    const result = recommendStageCats({
      cats: [controller],
      enemies: new Map([[1, redEnemy]]),
      stageEnemies: [{ enemyId: 1 }],
    })
    expect(result.items).toHaveLength(1)
    expect(result.items[0]!.stats.dps).toBeLessThan(MIN_RECOMMEND_DPS)
    expect(result.items[0]!.reasons.some(reason => reason.endsWith('控場'))).toBe(true)
  })

  it('returns nothing when no enemy can be resolved', () => {
    const result = recommendStageCats({
      cats,
      enemies: new Map(),
      stageEnemies: [{ enemyId: 999999 }],
    })
    expect(result.items).toEqual([])
    expect(result.profile.traits).toEqual([])
  })
})