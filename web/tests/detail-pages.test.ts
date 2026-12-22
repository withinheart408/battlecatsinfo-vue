import { afterEach, describe, expect, it } from 'vitest'
import {
  AB_DSHIELD,
  catEnv,
  loadAllCats,
  loadAllEnemies,
  units_scheme,
  type Cat,
} from '@/domain/generated/unit.mjs'
import { config } from '@/domain/generated/common.mjs'
import {
  buildTalentCostTable,
  buildTalentInfos,
  buildTraitIcons,
  buildXpTable,
  catHasSuperTalents,
  computeDetailedTable,
  computeSimpleStats,
  computeTalentTotals,
  defaultDetailedLevels,
  formatPreDelay,
  formatRangeLines,
  orbSpriteStyle,
} from '@/lib/catDetail'
import {
  buildEnemyStats,
  findEnemyAppearances,
  parseEnemyQuery,
} from '@/lib/enemyDetail'

function resetEnv() {
  catEnv.resetOrbs()
  catEnv.resetOthers()
  const treasures = config.getTreasures()
  const env = catEnv as unknown as { _treasures: number[] }
  env._treasures.length = 0
  Object.assign(env._treasures, treasures)
}

afterEach(() => {
  resetEnv()
})

describe('cat detail helpers', () => {
  it('builds detailed stat rows for a basic cat', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.id === 0) as Cat
    expect(cat).toBeTruthy()
    const form = cat.forms[0]
    const table = computeDetailedTable({ cat, form })
    expect(table.levels).toHaveLength(5)
    expect(table.hp).toHaveLength(6)
    expect(table.hp[0].lines[0]).toMatch(/\d/)
    expect(Number(table.hp[0].lines[0].replace(/,/g, ''))).toBeGreaterThan(0)
    expect(table.atk[0].lines[0]).toMatch(/\d/)
    expect(table.dps[0].lines[0]).toMatch(/\d/)
    expect(table.prices).toHaveLength(3)
    expect(table.kb).toBe(form.kb)
    expect(table.cd).toMatch(/\d/)
    expect(Array.isArray(table.traitIcons)).toBe(true)
    expect(table.rangeLines.length).toBeGreaterThan(0)
    expect(table.attackF).toMatch(/秒/)
  })

  it('derives default levels by form and reports super talents', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.forms.length >= 3) as Cat
    expect(defaultDetailedLevels(cat, cat.forms[0]).length).toBe(5)
    const third = defaultDetailedLevels(cat, cat.forms[2])
    expect(third).toHaveLength(5)
    expect(third).toEqual([...third].sort((a, b) => b - a))
    const superCat = cats.find(c => catHasSuperTalents(c))
    expect(superCat).toBeTruthy()
    const superLevels = defaultDetailedLevels(superCat!, superCat!.forms[2], true)
    expect(superLevels[0]).toBe(80)
    expect(superLevels).toEqual([...superLevels].sort((a, b) => b - a))
  })

  it('builds talent info and cost tables with interactive totals', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.talents) as Cat
    expect(cat).toBeTruthy()
    const form = cat.forms[2]
    const infos = buildTalentInfos(form, false)
    const table = buildTalentCostTable(form, false)
    expect(infos.length).toBe(table.names.length)
    expect(infos.length).toBeGreaterThan(0)
    expect(table.rows).toHaveLength(10)
    expect(table.totals.length).toBe(table.names.length)

    const maxed = computeTalentTotals(table, table.maxLvs)
    expect(maxed.totals).toEqual(table.totals)
    expect(maxed.grandTotal).toBe(table.grandTotal)

    const zeroed = computeTalentTotals(table, table.maxLvs.map(() => 0))
    expect(zeroed.grandTotal).toBe(0)

    const partial = table.maxLvs.map((max, i) => (i === 0 ? Math.min(1, max) : 0))
    const partialTotals = computeTalentTotals(table, partial)
    expect(partialTotals.grandTotal).toBe(table.rows[0].cells[0] ?? 0)
  })

  it('applies talent levels to the detailed table', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.talents) as Cat
    const form = cat.forms[2]
    const levels = [50, 50, 50, 50, 50]
    const base = computeDetailedTable({ cat, form, levels })
    const table = buildTalentCostTable(form, false)
    const maxed = computeDetailedTable({
      cat,
      form,
      levels,
      talentLevels: table.maxLvs,
    })
    const baseAll = base.hp.map(x => x.lines.join('|')).join('/') + base.atk.map(x => x.lines.join('|')).join('/')
    const maxAll = maxed.hp.map(x => x.lines.join('|')).join('/') + maxed.atk.map(x => x.lines.join('|')).join('/')
    expect(maxAll).not.toBe(baseAll)
  })

  it('builds simple layout stats and respects selected abilities', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.forms[0].ab && Object.keys(c.forms[0].ab).length > 0) as Cat
    const form = cat.forms[0]
    const plain = computeSimpleStats({ cat, form, level: 30 })
    const withAbilities = computeSimpleStats({
      cat,
      form,
      level: 30,
      selectedAbilities: new Set(Object.keys(form.ab).map(Number)),
    })
    expect(plain.hp.length).toBeGreaterThan(0)
    expect(plain.atk.length).toBeGreaterThan(0)
    expect(plain.dps.length).toBeGreaterThan(0)
    expect(plain.cd).toMatch(/\d/)
    expect(plain.price).toMatch(/\d/)
    const joinedPlain = plain.hp.join('|') + plain.atk.join('|') + plain.dps.join('|')
    const joinedAb = withAbilities.hp.join('|') + withAbilities.atk.join('|') + withAbilities.dps.join('|')
    expect(joinedAb).not.toBe(joinedPlain)
  })

  it('exposes range, delay, xp and image helpers', async () => {
    const cats = await loadAllCats()
    const cat = cats.find(c => c.forms[0].lds) as Cat
    expect(cat).toBeTruthy()
    expect(formatRangeLines(cat.forms[0]).length).toBeGreaterThanOrEqual(3)
    expect(formatPreDelay(cat.forms[0])).toMatch(/\d/)
    const xp = buildXpTable(cat)
    expect(xp.rows).toHaveLength(10)
    expect(xp.headers).toHaveLength(12)
    expect(buildTraitIcons(cat.forms[0]).every(url => url.startsWith('/img/i/e/'))).toBe(true)
    expect(orbSpriteStyle('attr', 0)).toBeNull()
    expect(orbSpriteStyle('attr', 1)?.backgroundPosition).toContain('1px')
    expect(units_scheme.talents.costs.length).toBeGreaterThan(0)
  })
})

describe('enemy detail helpers', () => {
  it('parses legacy multiplier query parameters', () => {
    expect(parseEnemyQuery({})).toEqual({ stageMult: 100, stageAtkMult: 100, stageCrownMult: 100 })
    expect(parseEnemyQuery({ mag: '250' })).toEqual({ stageMult: 250, stageAtkMult: 250, stageCrownMult: 100 })
    expect(parseEnemyQuery({ mult: 'x', atkMag: '300', stageMag: '200' })).toEqual({
      stageMult: 100,
      stageAtkMult: 300,
      stageCrownMult: 200,
    })
    expect(parseEnemyQuery({ mult: '150', atkMag: 'bad' })).toEqual({
      stageMult: 150,
      stageAtkMult: 150,
      stageCrownMult: 100,
    })
  })

  it('builds enemy stats and scales with multipliers', async () => {
    const enemies = await loadAllEnemies()
    const enemy = enemies.find(e => e.ab && Object.keys(e.ab).length > 0)!
    expect(enemy).toBeTruthy()
    const base = buildEnemyStats(enemy, { stageMult: 100, stageAtkMult: 100, stageCrownMult: 100 })
    const doubled = buildEnemyStats(enemy, { stageMult: 200, stageAtkMult: 200, stageCrownMult: 100 })
    const num = (s: string) => Number(s.replace(/,/g, '').split('/')[0])
    expect(num(doubled.hp)).toBeCloseTo(num(base.hp) * 2, 0)
    expect(num(doubled.atk)).toBeCloseTo(num(base.atk) * 2, 0)
    expect(base.title).toBeTruthy()
    expect(base.traits.length).toBeGreaterThan(0)
    expect(base.range).toMatch(/\d/)
    expect(base.pre).toMatch(/秒|F/)
    expect(base.descLines.length).toBeGreaterThan(0)
    expect(base.abilities.length).toBeGreaterThan(0)
    expect(base.abilities.every(a => a.kind && a.text)).toBe(true)
  })

  it('renders interactive demon shield ability and includes it in HP', async () => {
    const enemies = await loadAllEnemies()
    const enemy = enemies.find(e => e.ab && Object.hasOwn(e.ab, AB_DSHIELD))!
    expect(enemy).toBeTruthy()
    const plain = buildEnemyStats(enemy, { stageMult: 100, stageAtkMult: 100, stageCrownMult: 100 })
    const shield = plain.abilities.find(a => a.kind === 'shield')
    expect(shield).toBeTruthy()
    expect(shield!.text).toContain('惡魔盾')
    const selected = buildEnemyStats(
      enemy,
      { stageMult: 100, stageAtkMult: 100, stageCrownMult: 100 },
      new Set([AB_DSHIELD]),
    )
    const num = (s: string) => Number(s.replace(/,/g, ''))
    expect(num(selected.hp)).toBeGreaterThan(num(plain.hp))
    expect(selected.abilities.find(a => a.kind === 'shield')!.selected).toBe(true)
  })

  it('finds enemy appearances grouped by chapter and map', () => {
    const stages = [
      { id: 0, name: 'A', enemyLines: '1,x|2,y' },
      { id: 1, name: 'B', enemyLines: '1,y' },
      { id: 1000000, name: 'C', enemyLines: '0,y|1,z' },
    ]
    const maps = new Map([
      [0, { id: 0, name: 'Map 0' }],
      [1000, { id: 1000, name: 'Map 2' }],
    ])
    const groups = findEnemyAppearances(1, stages, maps, ['傳奇', '主篇章'])
    expect(groups).toHaveLength(2)
    expect(groups[0].groupName).toBe('傳奇')
    expect(groups[0].rows[0].stages.map(s => s.name)).toEqual(['A', 'B'])
    expect(groups[0].rows[0].stages[0].href).toBe('/stage?s=0-0-0')
    expect(groups[1].groupName).toBe('主篇章')
    expect(groups[1].rows[0].name).toBe('Map 2')
    expect(groups[1].rows[0].stages[0].href).toBe('/stage?s=1-0-0')
  })
})