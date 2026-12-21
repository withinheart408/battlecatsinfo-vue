import { describe, expect, it } from 'vitest'
import {
  loadAllCats,
  loadAllEnemies,
  units_scheme,
  catEnv,
} from '@/domain/generated/unit.mjs'
import { loadScheme } from '@/domain/generated/common.mjs'
import { TextSearcher } from '@/domain/generated/search.mjs'
import pegjs from '@/generated/parser.js'
import { compileExpression } from '@/lib/expr'

describe('legacy domain shim', () => {
  it('loads scheme with proto objects resolved', async () => {
    const scheme = await loadScheme('units')
    expect(Array.isArray(scheme.rarities)).toBe(true)
    expect(scheme.limited_cats instanceof Set).toBe(true)
    expect(units_scheme.rarities.length).toBeGreaterThan(0)
  })

  it('loads all cats with computed stats', async () => {
    const cats = await loadAllCats()
    expect(cats.length).toBeGreaterThan(800)
    const cat = cats.find(c => c.id === 77)
    expect(cat).toBeTruthy()
    const form = cat!.forms[0]
    expect(form.name).toBeTruthy()
    expect(form.hp).toBeGreaterThan(0)
    expect(form.dps).toBeGreaterThan(0)
    expect(catEnv).toBeTruthy()
  })

  it('loads all enemies', async () => {
    const enemies = await loadAllEnemies()
    expect(enemies.length).toBeGreaterThan(500)
    expect(enemies[0].name).toBeTruthy()
  })

  it('parses filter expressions', () => {
    const code = String(pegjs.parse('hp >= 1000 && trait & FLOAT'))
    expect(code).toContain('__hp')
    expect(code).toContain('>=1000')
    expect(compileExpression('hp >= 1000 && trait & FLOAT')({ __hp: () => 1200, __trait: () => 2 } as never)).toBeTruthy()
  })

  it('searches text with TextSearcher', () => {
    const searcher = new TextSearcher('bahamut', { fields: ['enName'] })
    expect(searcher.search({ enName: 'Bahamut Cat' })).toBe(true)
    expect(searcher.search({ enName: 'Macho Cat' })).toBe(false)
  })
})