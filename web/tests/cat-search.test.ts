import { describe, expect, it } from 'vitest'
import { createCatQueryMatcher, searchCatList } from '@/lib/catSearch'

const cats = [
  {
    id: 77,
    forms: [{ id: 0, name: '巴哈姆特', jpName: 'バハムート' }],
  },
  {
    id: 1,
    forms: [{ id: 1, name: '坦克貓', jpName: 'タンクネコ' }],
  },
  {
    id: 2,
    forms: [{ id: 2, name: '橡皮貓', jpName: 'ゴムネコ' }],
  },
]

describe('shared cat search', () => {
  it('matches cat ID, Chinese name and Japanese name', () => {
    expect(searchCatList(cats, '77').map(c => c.id)).toEqual([77])
    expect(searchCatList(cats, '巴哈').map(c => c.id)).toEqual([77])
    expect(searchCatList(cats, 'タンク').map(c => c.id)).toEqual([1])
    expect(searchCatList(cats, '')).toEqual([])
  })

  it('supports capping results and matching individual forms', () => {
    expect(searchCatList(cats, '貓', 2)).toHaveLength(2)
    const matcher = createCatQueryMatcher('巴哈')!
    expect(matcher.matchesForm(cats[0].forms[0])).toBe(true)
    expect(matcher.matchesForm(cats[1].forms[0])).toBe(false)
  })
})