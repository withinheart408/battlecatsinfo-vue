import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { fetchJson } from '@/domain/generated/common.mjs'
import { useCatalogStore } from '@/stores/catalog'
import type {
  MapData,
  Reward,
  StageCategories,
  StageData,
  StageScheme,
} from '@/lib/stage'

export interface StageBundle {
  categories: StageCategories
  schemes: StageScheme
  rewards: Record<string, Reward>
  enemyNames: (string | undefined)[]
  rarities: string[]
  maps: MapData[]
  stages: StageData[]
  mapById: Map<number, MapData>
  stageById: Map<number, StageData>
  mapsByGroup: Map<number, MapData[]>
  stagesByMap: Map<number, StageData[]>
}

let bundlePromise: Promise<StageBundle> | null = null

async function loadStageBundle(): Promise<StageBundle> {
  const catalog = useCatalogStore()
  const [mv, categories, schemes, rewardList, enemyList, unitsScheme] = await Promise.all([
    catalog.ensureMapsAndStages(),
    fetchJson('/data/stage_categories.json') as Promise<StageCategories>,
    fetchJson('/data/stage_scheme.json') as Promise<StageScheme>,
    fetchJson('/data/rewards.json') as Promise<Reward[]>,
    fetchJson('/data/enemy.json') as Promise<any[]>,
    fetchJson('/data/units_scheme.json') as Promise<any>,
  ])

  const maps = mv.maps as MapData[]
  const stages = mv.stages as StageData[]
  const mapById = new Map<number, MapData>(maps.map(m => [m.id, m]))
  const stageById = new Map<number, StageData>(stages.map(s => [s.id, s]))
  const mapsByGroup = new Map<number, MapData[]>()
  for (const m of maps) {
    const group = Math.floor(m.id / 1000)
    const list = mapsByGroup.get(group)
    if (list) list.push(m)
    else mapsByGroup.set(group, [m])
  }
  const stagesByMap = new Map<number, StageData[]>()
  for (const s of stages) {
    const mapId = Math.floor(s.id / 1000)
    const list = stagesByMap.get(mapId)
    if (list) list.push(s)
    else stagesByMap.set(mapId, [s])
  }

  const rewards: Record<string, Reward> = {}
  for (const r of rewardList) rewards[r.id] = r

  const enemyNames: (string | undefined)[] = []
  for (const e of enemyList) enemyNames[e.i] = e.name

  return {
    categories,
    schemes,
    rewards,
    enemyNames,
    rarities: unitsScheme.rarities ?? [],
    maps,
    stages,
    mapById,
    stageById,
    mapsByGroup,
    stagesByMap,
  }
}

export const useStageStore = defineStore('stage', () => {
  const bundle = shallowRef<StageBundle | null>(null)

  async function ensureLoaded(): Promise<StageBundle> {
    if (bundle.value) return bundle.value
    if (!bundlePromise) {
      bundlePromise = loadStageBundle().then((b) => {
        bundle.value = b
        return b
      })
      bundlePromise.catch(() => {
        bundlePromise = null
      })
    }
    return bundlePromise
  }

  return { bundle, ensureLoaded }
})