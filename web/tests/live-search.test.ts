import { describe, expect, it } from 'vitest'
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