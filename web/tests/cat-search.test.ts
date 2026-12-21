import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCatQueryMatcher, isSummonSpirit, searchCatList } from '@/lib/catSearch'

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

describe('shared cat search relevance', () => {
  beforeEach(() => {
    localStorage.setItem('hansCrossSearch', '1')
  })
  afterEach(() => {
    localStorage.removeItem('hansCrossSearch')
  })

  it('orders exact, prefix, then shorter high-coverage name matches first', () => {
    const ranked = [
      { id: 1, forms: [{ id: 1, name: '聖騎士貓', jpName: 'x' }] },
      { id: 2, forms: [{ id: 2, name: '騎士', jpName: 'x' }] },
      { id: 3, forms: [{ id: 3, name: '騎士貓', jpName: 'x' }] },
      { id: 4, forms: [{ id: 4, name: '晦月騎士黑路諾斯', jpName: 'x' }] },
      { id: 5, forms: [{ id: 5, name: '「孤月騎士路諾斯」的精靈', jpName: 'x' }] },
    ]
    expect(searchCatList(ranked, '骑士').map(c => c.id)).toEqual([2, 3, 1, 4, 5])
  })

  it('applies the compare-page cap only after relevance ranking', () => {
    const names: [number, string][] = [
      [20, '西點師傅'],
      [57, '聖騎士貓'],
      [85, '龍騎士皇帝巴魯斯'],
      [187, '假日的騎士悠凡斯CC'],
      [241, '雪妖精・雪白八戒貓μ'],
      [253, '火龍騎士'],
      [426, '噴噴貓騎士L號'],
      [570, '萬聖節騎士巴魯斯'],
      [837, '滿月騎士路諾斯'],
      [838, '「幼騎士路諾」的精靈'],
      [839, '「滿月騎士路諾斯」的精靈'],
      [859, '晦月騎士黑路諾斯'],
      [860, '「孤月騎士路諾斯」的精靈'],
    ]
    const all = names.map(([id, name]) => {
      if (id === 859) {
        return {
          id,
          forms: [
            { id, name: '孤月騎士路諾斯', jpName: '孤月の騎士ルーノス' },
            { id, name: '晦月騎士黑路諾斯', jpName: '晦月の騎士ダークルーノス' },
          ],
        }
      }
      if (id === 860) {
        return {
          id,
          info: { obtn: ['可由貓咪召喚出'] },
          forms: [{ id, name, jpName: '「孤月の騎士ルーノス」の精霊' }],
        }
      }
      return {
        id,
        forms: [{ id, name, jpName: 'x' }],
      }
    })
    const top8 = searchCatList(all, '骑士', 8)
    expect(top8).toHaveLength(8)
    expect(top8.map(c => c.id)).toContain(859)
    expect(top8.map(c => c.id)).toContain(860)
    expect(searchCatList(all, '晦月骑士', 8).map(c => c.id)).toEqual([859, 860])
    expect(isSummonSpirit(all.find(c => c.id === 860))).toBe(true)
    expect(isSummonSpirit(all.find(c => c.id === 859))).toBe(false)
    // Numeric ID searches stay exact.
    expect(searchCatList(all, '859').map(c => c.id)).toEqual([859])
  })

  it('ranks a match on the displayed form above an earlier-form-only match', () => {
    const earlierOnly = {
      id: 90,
      forms: [
        { id: 90, name: '騎士貓', jpName: 'x' },
        { id: 90, name: '大魔王', jpName: 'x' },
      ],
    }
    const displayed = {
      id: 91,
      forms: [{ id: 91, name: '見習騎士', jpName: 'x' }],
    }
    const matcher = createCatQueryMatcher('骑士')!
    expect(matcher.scoreCat(earlierOnly, earlierOnly.forms[1]))
      .toBeLessThan(matcher.scoreCat(displayed, displayed.forms[0]))
  })
})