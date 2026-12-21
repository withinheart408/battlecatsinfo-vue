import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { loadAllCats, loadAllEnemies } from '@/domain/generated/unit.mjs'
import { fetchJson } from '@/domain/generated/common.mjs'
import options from '@/generated/options.json'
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

export const enemySpecies: EnemySpecies[] = (options as any).enemySpecies ?? []
export { siteVersions }

const detailCache = new Map<string, Promise<any>>()

// loadAllCats()/loadAllEnemies() mutate the raw data in place (talents string →
// Int16Array), so the parsed lists must be created once per page session and
// shared across store instances.
let catsModulePromise: Promise<any[]> | null = null
let enemiesModulePromise: Promise<any[]> | null = null

function loadCatsOnce(): Promise<any[]> {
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
      return list
    })
    catsModulePromise.catch(() => {
      catsModulePromise = null
    })
  }
  return catsModulePromise
}

function loadEnemiesOnce(): Promise<any[]> {
  if (!enemiesModulePromise) {
    enemiesModulePromise = loadAllEnemies()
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
export function formatCombos(combos: ComboRow[], scheme: ComboScheme): Record<string, FormattedCombo[]> {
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
  const cats = shallowRef<any[] | null>(null)
  const enemies = shallowRef<any[] | null>(null)
  const gachas = shallowRef<GachaIndexItem[] | null>(null)
  const collabs = shallowRef<CollabIndex | null>(null)
  const combos = shallowRef<Record<string, FormattedCombo[]> | null>(null)
  const maps = shallowRef<any[] | null>(null)
  const stages = shallowRef<any[] | null>(null)
  const activeMaps = shallowRef<Map<number, any> | null>(null)
  const activeStages = shallowRef<Map<number, any> | null>(null)
  const translations = new Map<string, any[]>()

  let catsPromise: Promise<any[]> | null = null
  let enemiesPromise: Promise<any[]> | null = null

  async function ensureCats(): Promise<any[]> {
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

  async function ensureEnemies(): Promise<any[]> {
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
      translations.set(name, await loadJsonCached<any[]>(`translation:${name}`, `/data/${name}.json`))
    }
    return translations.get(name)!
  }

  async function ensureGachas(): Promise<GachaIndexItem[]> {
    if (!gachas.value) {
      const data = await loadJsonCached<{ gachas: GachaIndexItem[] }>('gachas', '/data/gachas.json')
      gachas.value = data.gachas
    }
    return gachas.value
  }

  async function loadGachaDetail(slug: string): Promise<GachaDetailData> {
    return loadJsonCached<GachaDetailData>(`gacha:${slug}`, `/data/gacha/${encodeURIComponent(slug)}.json`)
  }

  async function ensureCollabs(): Promise<CollabIndex> {
    if (!collabs.value) {
      collabs.value = await loadJsonCached<CollabIndex>('collabs', '/data/collabs.json')
    }
    return collabs.value
  }

  async function loadCollabDetail(slug: string): Promise<CollabDetail> {
    return loadJsonCached<CollabDetail>(`collab:${slug}`, `/data/collab/${encodeURIComponent(slug)}.json`)
  }

  async function ensureCombos(): Promise<Record<string, FormattedCombo[]>> {
    if (!combos.value) {
      const [rows, scheme] = await Promise.all([
        loadJsonCached<ComboRow[]>('combos', '/data/combos.json'),
        loadJsonCached<ComboScheme>('combosScheme', '/data/combos_scheme.json'),
      ])
      combos.value = formatCombos(rows, scheme)
    }
    return combos.value
  }

  async function ensureMapsAndStages(): Promise<{ maps: any[]; stages: any[] }> {
    if (!maps.value || !stages.value) {
      // Legacy map.json / stage.json are objects keyed by numeric id; expose
      // id-ascending arrays (like the old IndexedDB cursor order) and a lookup map.
      const [rawMaps, rawStages] = await Promise.all([
        loadJsonCached<Record<string, any>>('maps', '/data/map.json'),
        loadJsonCached<Record<string, any>>('stages', '/data/stage.json'),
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