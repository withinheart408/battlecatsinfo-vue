import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DataValidationError,
  assertValid,
  schemas,
  type CatRecord,
  type EnemyRecord,
} from '@/lib/data-schemas'

function loadData(name: string): unknown {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'public/data', name), 'utf8'))
}

describe('generated data schemas', () => {
  it('accepts the current legacy build output', () => {
    const checks: [string, Parameters<typeof assertValid>[0]][] = [
      ['cat.json', schemas.cats],
      ['enemy.json', schemas.enemies],
      ['tcat.json', schemas.translations],
      ['tenemy.json', schemas.translations],
      ['tstage.json', schemas.translations],
      ['map.json', schemas.maps],
      ['stage.json', schemas.stages],
      ['rewards.json', schemas.rewards],
      ['gachas.json', schemas.gachas],
      ['collabs.json', schemas.collabs],
      ['stage_categories.json', schemas.stageCategories],
      ['stage_scheme.json', schemas.stageScheme],
      ['units_scheme.json', schemas.unitsScheme],
      ['combos.json', schemas.comboRows],
      ['combos_scheme.json', schemas.comboScheme],
    ]
    for (const [name, schema] of checks) {
      expect(() => assertValid(schema, loadData(name), name), name).not.toThrow()
    }
    expect(assertValid<CatRecord[]>(schemas.cats, loadData('cat.json'), 'cat.json').length).toBeGreaterThan(0)
    expect(assertValid<EnemyRecord[]>(schemas.enemies, loadData('enemy.json'), 'enemy.json').length).toBeGreaterThan(0)
  })

  it('reports the failing field path', () => {
    expect(() =>
      assertValid(schemas.cats, [{ i: 'bad', forms: [] }], 'cat.json'),
    ).toThrowError(DataValidationError)
    expect(() =>
      assertValid(schemas.cats, [{ i: 'bad', forms: [] }], 'cat.json'),
    ).toThrowError(/cat\.json.*i/)
  })
})