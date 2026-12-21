import { describe, expect, it } from 'vitest'
import { buildAutoFilterCode, selectFormsForMode } from '@/lib/catListFilter'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'

function fakeCat(id: number, formCount: number): Cat {
  return {
    id,
    forms: Array.from({ length: formCount }, (_, index) => ({ id, lvc: index })),
  } as unknown as Cat
}

describe('cat list filters', () => {
  it('builds auto filter code in the historical order', () => {
    expect(
      buildAutoFilterCode({
        cattypes: ['a', 'b'],
        traits: ['red', 'floating'],
        atks: ['area'],
        abs: ['strong'],
        traitMode: 'AND',
        atkMode: 'OR',
        abilityMode: 'AND',
      }),
    ).toBe('(a||b)&&((red)&&(floating))&&(area)&&(strong)')
    expect(
      buildAutoFilterCode({
        cattypes: [],
        traits: [],
        atks: [],
        abs: [],
        traitMode: 'AND',
        atkMode: 'AND',
        abilityMode: 'AND',
      }),
    ).toBe('1')
  })

  it('selects forms for each form mode', () => {
    const cats = [fakeCat(1, 3), fakeCat(2, 1)]
    expect(selectFormsForMode(cats, 0).map(form => form.lvc)).toEqual([0, 1, 2, 0])
    expect(selectFormsForMode(cats, 1).map(form => form.id)).toEqual([1, 2])
    expect(selectFormsForMode(cats, 2).map(form => form.id)).toEqual([1])
    expect(selectFormsForMode(cats, 3).map(form => form.id)).toEqual([1])
    expect(selectFormsForMode(cats, 5).map(form => `${form.id}-${form.lvc}`)).toEqual(['1-2', '2-0'])
  })
})
