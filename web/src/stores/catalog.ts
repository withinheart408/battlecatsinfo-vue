import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import {
  loadAllCats,
  loadAllEnemies,
  type Cat,
  type Enemy,
} from '@/domain/generated/unit.mjs'
import { fetchJson } from '@/domain/generated/common.mjs'
import options from '@/generated/options.json'
import type { MapData, StageData } from '@/lib/stage'
import { assertValid, fetchValidated, schemas } from '@/lib/data-schemas'
import { siteVersions } from '@/lib/site-info'
import type {
  CollabDetail,
  CollabIndex,
  ComboRow,
  ComboScheme,
  FormattedCombo,
  GachaDetailData,
  GachaIndexItem,
  TranslationRow,
} from '@/types'

export interface EnemySpecies {
  name: string
  ids: number[]
}

const optionsData = options as { enemySpecies?: EnemySpecies[] }
export const enemySpecies: EnemySpecies[] = optionsData.enemySpecies ?? []
export { siteVersions }

const detailCache = new Map<string, Promise<unknown>>()

// loadAllCats()/loadAllEnemies() mutate the raw data in place (talents string →
// Int16Array), so the parsed lists must be created once per page session and
// shared across store instances.
let catsModulePromise: Promise<Cat[]> | null = null
let enemiesModulePromise: Promise<Enemy[]> | null = null

function loadCatsOnce(): Promise<Cat[]> {
  if (!catsModulePromise) {
    catsModulePromise = loadAllCats().then(list => {
      // Same talent pre-application as template/js/search.js
      for (const cat of list) {
        for (let j = 2; j < cat.forms.length; ++j) {
          const tf = cat.forms[j]
          if (!tf?.talents) break
          tf.applyAllTalents()
        }
      }
      return assertValid<Cat[]>(schemas.cats, list, 'cat.json')
    })
    catsModulePromise.catch(() => {
      catsModulePromise = null
    })
  }
  return catsModulePromise
}

function loadEnemiesOnce(): Promise<Enemy[]> {
  if (!enemiesModulePromise) {
    enemiesModulePromise = loadAllEnemies().then(list =>
      assertValid<Enemy[]>(schemas.enemyInstances, list, 'enemy.json'),
    )
    enemiesModulePromise.catch(() => {
      enemiesModulePromise = null
    })
  }
  return enemiesModulePromise
}

function loadJsonCached<T>(key: string, url: string): Promise<T> {
  let pending = detailCache.get(key) as Promise<T> | undefined
  if (!pending) {
    pending = fetchJson(url) as Promise<T>
    pending.catch(() => detailCache.delete(key))
    detailCache.set(key, pending)
  }
  return pending
}

/** Mirrors js/combos.js formatting of combos.json + combos_scheme.json. */
export function formatCombos(
  combos: ComboRow[],
  scheme: ComboScheme,
): Record<string, FormattedCombo[]> {
  const formatted: Record<string, FormattedCombo[]> = {}
  for (const name of scheme.names) formatted[name] = []
  for (const [name, type, level, units, req, cat] of combos) {
    const desc = `${scheme.descriptions[type].replace('#', String(scheme.values[type][level]))} 【${scheme.levels[level]}】`
    const requirement = req > 1 ? scheme.requirements[req] ?? null : null
    const category = scheme.categories[cat ?? '-1']
    formatted[scheme.names[type]].push({ name, desc, requirement, units, category })
  }
  for (const type in formatted) {
    formatted[type].sort((a, b) => a.units.length - b.units.length)
  }
  return formatted
}

export const useCatalogStore = defineStore('catalog', () => {
  const cats = shallowRef<Cat[] | null>(null)
  const enemies = shallowRef<Enemy[] | null>(null)
  const gachas = shallowRef<GachaIndexItem[] | null>(null)
  const collabs = shallowRef<CollabIndex | null>(null)
  const combos = shallowRef<Record<string, FormattedCombo[]> | null>(null)
  const maps = shallowRef<MapData[] | null>(null)
  const stages = shallowRef<StageData[] | null>(null)
  const activeMaps = shallowRef<Map<number, MapData> | null>(null)
  const activeStages = shallowRef<Map<number, StageData> | null>(null)
  const translations = new Map<string, TranslationRow[]>()

  let catsPromise: Promise<Cat[]> | null = null
  let enemiesPromise: Promise<Enemy[]> | null = null

  async function ensureCats(): Promise<Cat[]> {
    if (cats.value) return cats.value
    if (!catsPromise) {
      catsPromise = loadCatsOnce().then(list => {
        cats.value = list
        return list
      })
      catsPromise.catch(() => {
        catsPromise = null
      })
    }
    return catsPromise
  }

  async function ensureEnemies(): Promise<Enemy[]> {
    if (enemies.value) return enemies.value
    if (!enemiesPromise) {
      enemiesPromise = loadEnemiesOnce().then(list => {
        enemies.value = list
        return list
      })
      enemiesPromise.catch(() => {
        enemiesPromise = null
      })
    }
    return enemiesPromise
  }

  async function ensureTranslations(name: string): Promise<TranslationRow[]> {
    if (!translations.has(name)) {
      const rows = await fetchValidated<TranslationRow[]>(
        `/data/${name}.json`,
        schemas.translations,
        `translation:${name}`,
      )
      translations.set(name, rows)
    }
    return translations.get(name)!
  }

  async function ensureGachas(): Promise<GachaIndexItem[]> {
    if (!gachas.value) {
      const data = await fetchValidated<{ gachas: GachaIndexItem[] }>(
        '/data/gachas.json',
        schemas.gachas,
      )
      gachas.value = data.gachas
    }
    return gachas.value
  }

  async function loadGachaDetail(slug: string): Promise<GachaDetailData> {
    return loadJsonCached<GachaDetailData>(
      `gacha:${slug}`,
      `/data/gacha/${encodeURIComponent(slug)}.json`,
    )
  }

  async function ensureCollabs(): Promise<CollabIndex> {
    if (!collabs.value) {
      collabs.value = await fetchValidated<CollabIndex>('/data/collabs.json', schemas.collabs)
    }
    return collabs.value
  }

  async function loadCollabDetail(slug: string): Promise<CollabDetail> {
    return loadJsonCached<CollabDetail>(
      `collab:${slug}`,
      `/data/collab/${encodeURIComponent(slug)}.json`,
    )
  }

  async function ensureCombos(): Promise<Record<string, FormattedCombo[]>> {
    if (!combos.value) {
      const [rows, scheme] = await Promise.all([
        fetchValidated<ComboRow[]>('/data/combos.json', schemas.comboRows),
        fetchValidated<ComboScheme>('/data/combos_scheme.json', schemas.comboScheme),
      ])
      combos.value = formatCombos(rows, scheme)
    }
    return combos.value
  }

  async function ensureMapsAndStages(): Promise<{ maps: MapData[]; stages: StageData[] }> {
    if (!maps.value || !stages.value) {
      // Legacy map.json / stage.json are objects keyed by numeric id; expose
      // id-ascending arrays (like the old IndexedDB cursor order) and a lookup map.
      const [rawMaps, rawStages] = await Promise.all([
        fetchValidated<Record<string, MapData>>('/data/map.json', schemas.maps),
        fetchValidated<Record<string, StageData>>('/data/stage.json', schemas.stages),
      ])
      const mapList = Object.values(rawMaps).sort((a, b) => a.id - b.id)
      const stageList = Object.values(rawStages).sort((a, b) => a.id - b.id)
      activeMaps.value = new Map(mapList.map(m => [m.id, m]))
      activeStages.value = new Map(stageList.map(s => [s.id, s]))
      maps.value = mapList
      stages.value = stageList
    }
    return { maps: maps.value!, stages: stages.value! }
  }

  return {
    cats,
    enemies,
    gachas,
    collabs,
    combos,
    maps,
    stages,
    activeMaps,
    activeStages,
    ensureCats,
    ensureEnemies,
    ensureTranslations,
    ensureGachas,
    loadGachaDetail,
    ensureCollabs,
    loadCollabDetail,
    ensureCombos,
    ensureMapsAndStages,
  }
})