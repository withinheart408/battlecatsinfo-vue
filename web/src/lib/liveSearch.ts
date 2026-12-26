import { TextSearcher, stagePageHref } from '@/domain/generated/search.mjs'
import type { CatRecord, EnemyRecord } from '@/lib/data-schemas'
import type { MapData, StageData } from '@/lib/stage'
import type { CollabNavItem, GachaIndexItem, TranslationRow } from '@/types'

export interface SearchBundle {
  cats: CatRecord[]
  enemies: EnemyRecord[]
  maps: MapData[]
  stages: StageData[]
  catTranslations: Map<number, TranslationRow>
  enemyTranslations: TranslationRow[]
  stageTranslations: TranslationRow[]
  gachas: GachaIndexItem[]
  collabs: CollabNavItem[]
  moreLoading: boolean
  hadError: boolean
}

export interface SearchResultItem {
  main: string
  sub?: string
  href?: string
  to?: string | { name: string; params: { slug: string } }
}

export interface SearchSection {
  title: string
  more: { label: string; href?: string; to?: string }
  total: number
  items: SearchResultItem[]
}

export function buildSearchSections(q: string, data: SearchBundle): SearchSection[] {
  if (!q) return []

  // Always map simplified Chinese input to its traditional variants, matching
  // the cat search page so "海贼猫" finds "海賊貓" without toggling the Beta
  // hansCrossSearch setting in localStorage.
  const searcher = new TextSearcher(q, {
    fields: ['name', 'jpName', 'nameJp', 'en', 'kr'],
    hansCrossSearch: true,
  })
  const translationSearcher = new TextSearcher(q, {
    fields: ['tw', 'jp', 'en', 'kr'],
    hansCrossSearch: true,
  })

  const catsFound = data.cats.filter(cat => {
    const tr = data.catTranslations.get(cat.i)
    return (
      (tr && translationSearcher.search(tr)) ||
      (cat.forms ?? []).some(form => searcher.search(form))
    )
  })
  const matchedEnemyNames = new Set(
    data.enemyTranslations
      .filter(item => translationSearcher.search(item))
      .flatMap(item => [item.tw, item.jp])
      .filter(Boolean),
  )
  const enemiesFound = data.enemies.filter(
    enemy =>
      searcher.search(enemy) ||
      matchedEnemyNames.has(enemy.name) ||
      matchedEnemyNames.has(enemy.jpName),
  )
  const matchedStageNames = new Set(
    data.stageTranslations
      .filter(item => translationSearcher.search(item))
      .flatMap(item => [item.tw, item.jp])
      .filter(Boolean),
  )
  const mapsFound = data.maps.filter(
    m => searcher.search(m) || matchedStageNames.has(m.name) || matchedStageNames.has(m.nameJp),
  )
  const stagesFound = data.stages.filter(
    s => searcher.search(s) || matchedStageNames.has(s.name) || matchedStageNames.has(s.nameJp),
  )
  const gachaSearcher = new TextSearcher(q, {
    fields: ['name', 'jp_name', 'en_name'],
    hansCrossSearch: true,
  })
  const gachasFound = data.gachas.filter(item => gachaSearcher.search(item))
  const collabsFound = data.collabs.filter(item => gachaSearcher.search(item))

  const encoded = encodeURIComponent(q)
  const out: SearchSection[] = []

  out.push({
    title: '貓咪',
    total: catsFound.length,
    more: { label: '查看全部 →', to: `/cats?q=${encoded}` },
    items: catsFound.map(item => ({
      href: `/unit?id=${item.i}`,
      main: item.forms?.[0]?.name || item.forms?.[0]?.jpName || `#${item.i}`,
      sub: item.forms?.[0]?.jpName || '',
    })),
  })
  out.push({
    title: '敵人',
    total: enemiesFound.length,
    more: { label: '查看全部 →', to: `/enemies?q=${encoded}` },
    items: enemiesFound.map(item => ({
      href: `/enemy?id=${item.i}`,
      main: item.name || item.jpName || `#${item.i}`,
      sub: item.jpName || '',
    })),
  })

  const stageResults: { item: MapData | StageData; isMap: boolean }[] = [
    ...stagesFound.map(item => ({ item, isMap: false })),
    ...mapsFound.map(item => ({ item, isMap: true })),
  ]
  out.push({
    title: '關卡',
    total: stageResults.length,
    more: { label: '查看全部 →', to: `/stage?q=${encoded}` },
    items: stageResults.map(({ item, isMap }) => {
      const url = stagePageHref(item, isMap)
      return {
        to: `/stage${url.search}`,
        main: item.name || item.nameJp || `#${item.id}`,
        sub: item.nameJp || '',
      }
    }),
  })
  out.push({
    title: '轉蛋',
    total: gachasFound.length,
    more: { label: '查看全部 →', to: '/gachas' },
    items: gachasFound.map(item => ({
      to: { name: 'gacha-detail', params: { slug: item.slug } },
      main: item.name || item.jp_name || item.en_name,
      sub: item.en_name || item.jp_name || '',
    })),
  })
  out.push({
    title: '合作',
    total: collabsFound.length,
    more: { label: '查看全部 →', to: '/collabs' },
    items: collabsFound.map(item => ({
      to: { name: 'collab-detail', params: { slug: item.slug } },
      main: item.name || item.jp_name || item.en_name,
      sub: item.en_name || item.jp_name || '',
    })),
  })

  return out.filter(section => section.items.length > 0)
}