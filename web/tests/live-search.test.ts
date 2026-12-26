import { afterEach, describe, expect, it } from 'vitest'
import { buildSearchSections, type SearchBundle } from '@/lib/liveSearch'

function bundle(overrides: Partial<SearchBundle> = {}): SearchBundle {
  return {
    cats: [],
    enemies: [],
    maps: [],
    stages: [],
    catTranslations: new Map(),
    enemyTranslations: [],
    stageTranslations: [],
    gachas: [],
    collabs: [],
    moreLoading: false,
    hadError: false,
    ...overrides,
  }
}

describe('live search sections', () => {
  afterEach(() => {
    localStorage.removeItem('hansCrossSearch')
  })

  it('maps simplified Chinese queries to traditional names without the beta toggle', () => {
    localStorage.removeItem('hansCrossSearch')
    const data = bundle({
      cats: [{ i: 48, forms: [{ name: '海賊貓', jpName: 'ねこ海賊' }] } as unknown as SearchBundle['cats'][number]],
      catTranslations: new Map([
        [
          48,
          {
            i: 48,
            tw: '海賊貓|虎克貓船長|喵克・史派羅',
            jp: 'ねこ海賊',
            en: 'Pirate Cat',
            kr: '',
          } as unknown as SearchBundle['catTranslations'] extends Map<number, infer V> ? V : never,
        ],
      ]),
      enemies: [{ i: 1, name: '貓怪', jpName: 'ねこ怪' } as unknown as SearchBundle['enemies'][number]],
      enemyTranslations: [
        { i: 1, tw: '貓怪', jp: 'ねこ怪', en: '', kr: '' } as unknown as SearchBundle['enemyTranslations'][number],
      ],
      stages: [{ id: 1001, name: '海賊貓塔', nameJp: 'ねこ海賊タワー' } as unknown as SearchBundle['stages'][number]],
      stageTranslations: [
        { i: 1001, tw: '海賊貓塔', jp: 'ねこ海賊タワー', en: '', kr: '' } as unknown as SearchBundle['stageTranslations'][number],
      ],
      gachas: [
        {
          slug: 'Cat_Capsules',
          name: '貓咪轉蛋',
          jp_name: 'にゃんこガチャ',
          en_name: 'Cat Capsules',
          img: '',
          width: 860,
          height: 240,
          type: 'normal',
          collab: false,
        },
      ],
    })
    const sections = buildSearchSections('海贼猫', data)
    expect(sections.find(s => s.title === '貓咪')?.total).toBe(1)
    expect(sections.find(s => s.title === '貓咪')?.items[0].main).toBe('海賊貓')
    expect(sections.find(s => s.title === '關卡')?.items[0].main).toBe('海賊貓塔')
    expect(buildSearchSections('猫怪', data).find(s => s.title === '敵人')?.items[0].main).toBe('貓怪')
    expect(buildSearchSections('猫咪转蛋', data).find(s => s.title === '轉蛋')?.items[0].main).toBe('貓咪轉蛋')
  })

  it('matches gacha and collab Chinese names and links to Vue routes', () => {
    const data = bundle({
      gachas: [
        {
          slug: 'Cat_Capsules',
          name: '貓咪轉蛋',
          jp_name: 'にゃんこガチャ',
          en_name: 'Cat Capsules',
          img: '',
          width: 860,
          height: 240,
          type: 'normal',
          collab: false,
        },
      ],
      collabs: [
        {
          slug: 'Gudetama',
          name: '蛋黃哥',
          jp_name: 'ぐでたま',
          en_name: 'Gudetama',
          img: null,
        },
      ],
    })
    const gachaSection = buildSearchSections('貓咪轉蛋', data).find(s => s.title === '轉蛋')
    expect(gachaSection?.items[0]).toMatchObject({
      main: '貓咪轉蛋',
      to: { name: 'gacha-detail', params: { slug: 'Cat_Capsules' } },
    })
    const collabSection = buildSearchSections('蛋黃哥', data).find(s => s.title === '合作')
    expect(collabSection?.items[0]).toMatchObject({
      main: '蛋黃哥',
      to: { name: 'collab-detail', params: { slug: 'Gudetama' } },
    })
  })
})