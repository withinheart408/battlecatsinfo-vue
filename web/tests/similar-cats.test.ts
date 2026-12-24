import { describe, expect, it } from 'vitest'
import { loadAllCats } from '@/domain/generated/unit.mjs'
import { findSimilarCats } from '@/lib/similarCats'

describe('similar cats helper', () => {
  it('ranks similar cats by shared abilities and max-level stats', async () => {
    const cats = await loadAllCats()
    const matches = findSimilarCats(cats, 718, 1, { limit: 8 })
    expect(matches).toHaveLength(8)
    expect(matches.every(match => match.cat.id !== 718)).toBe(true)
    expect(matches.map(m => m.score)).toEqual([...matches.map(m => m.score)].sort((a, b) => b - a))
    expect(matches[0].score).toBeGreaterThanOrEqual(80)
    expect(matches[0].sharedAbilities.some(ability => ability.name === '耐打')).toBe(true)
    expect(matches[0].reasons.length).toBeGreaterThan(0)
    expect(matches[0].stats.hp).toBeGreaterThan(0)
    expect(matches[0].stats.dps).toBeGreaterThan(0)
  })

  it('supports excluding ids, form clamping and unknown targets', async () => {
    const cats = await loadAllCats()
    const excluded = findSimilarCats(cats, 718, 1, { limit: 5, excludeIds: [708] })
    expect(excluded.map(match => match.cat.id)).not.toContain(708)
    const fromFirstForm = findSimilarCats(cats, 452, 0, { limit: 4 })
    expect(fromFirstForm[0].formIndex).toBe(0)
    // Higher requested form index clamps to the candidate's final form.
    const fromThirdForm = findSimilarCats(cats, 452, 2, { limit: 4 })
    expect(fromThirdForm.every(match => match.formIndex <= match.cat.forms.length - 1)).toBe(true)
    expect(findSimilarCats(cats, 999999, 0)).toEqual([])
  })
})