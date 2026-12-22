// Runtime schemas for JSON boundaries. These validate upstream-generated data
// before it enters typed app code, so a legacy build change fails loudly with a
// field path instead of surfacing as an undefined error deep in a view.
import * as v from 'valibot'
import { fetchJson } from '@/domain/generated/common.mjs'
import type {
  CollabIndex,
  ComboRow,
  ComboScheme,
  GachaIndexItem,
} from '@/types'
import type {
  MapData,
  Reward,
  StageCategories,
  StageData,
  StageScheme,
} from '@/lib/stage'

export class DataValidationError extends Error {
  constructor(label: string, detail: string) {
    super(`Invalid data in ${label}: ${detail}`)
    this.name = 'DataValidationError'
  }
}

/** Run a schema against data without cloning it, preserving class instances. */
export function assertValid<T>(
  schema: v.GenericSchema,
  data: unknown,
  label: string,
): T {
  const result = v.safeParse(schema, data)
  if (!result.success) {
    const issue = result.issues[0]
    const path = issue ? v.getDotPath(issue) : null
    const detail = `${issue?.message ?? 'unknown error'}${path ? ` at ${path}` : ''}`
    throw new DataValidationError(label, detail)
  }
  return data as T
}

export async function fetchValidated<T>(
  url: string,
  schema: v.GenericSchema,
  label = url,
): Promise<T> {
  const data = await fetchJson(url)
  return assertValid<T>(schema, data, label)
}

export interface CatFormRecord {
  id?: number
  lvc?: number
  name: string
  jpName: string
  desc?: string
  [key: string]: unknown
}

export interface CatRecord {
  i: number
  id?: number
  info?: {
    rarity?: number
    obtn?: unknown
    [key: string]: unknown
  }
  forms: CatFormRecord[]
  [key: string]: unknown
}

export interface EnemyRecord {
  i: number
  name: string
  jpName: string
  desc?: string
  [key: string]: unknown
}

const CatFormSchema = v.looseObject({
  id: v.optional(v.number()),
  lvc: v.optional(v.number()),
  name: v.string(),
  jpName: v.string(),
  desc: v.optional(v.string()),
})

export const CatRecordSchema = v.looseObject({
  i: v.number(),
  id: v.optional(v.number()),
  info: v.optional(
    v.looseObject({
      rarity: v.optional(v.number()),
      obtn: v.optional(v.unknown()),
    }),
  ),
  forms: v.array(CatFormSchema),
})

export const CatListSchema = v.pipe(v.array(CatRecordSchema), v.minLength(1))

export const EnemyRecordSchema = v.looseObject({
  i: v.number(),
  name: v.string(),
  jpName: v.string(),
  desc: v.optional(v.string()),
})

export const EnemyListSchema = v.pipe(v.array(EnemyRecordSchema), v.minLength(1))

/** Generated Enemy instances expose getters (id/name/jpName) instead of raw `i`. */
export const EnemyInstanceSchema = v.looseObject({
  id: v.number(),
  name: v.string(),
  jpName: v.string(),
  info: v.looseObject({
    i: v.number(),
    name: v.string(),
    jpName: v.string(),
  }),
})

export const EnemyInstanceListSchema = v.pipe(
  v.array(EnemyInstanceSchema),
  v.minLength(1),
)

export const TranslationListSchema = v.array(
  v.looseObject({
    i: v.optional(v.number()),
    tw: v.optional(v.string()),
    jp: v.optional(v.string()),
    en: v.optional(v.string()),
    kr: v.optional(v.string()),
  }),
)

const MapRecordSchema = v.looseObject({
  id: v.number(),
  name: v.optional(v.string()),
  nameJp: v.optional(v.string()),
  stars: v.optional(v.array(v.number())),
  flags: v.optional(v.number()),
})

const StageRecordSchema = v.looseObject({
  id: v.number(),
  name: v.optional(v.string()),
  nameJp: v.optional(v.string()),
  xp: v.number(),
  hp: v.number(),
  energy: v.number(),
  len: v.number(),
  rand: v.number(),
  max: v.number(),
  minSpawn: v.number(),
  bg: v.number(),
  enemyLines: v.string(),
})

export const MapRecordMapSchema = v.record(v.string(), MapRecordSchema)
export const StageRecordMapSchema = v.record(v.string(), StageRecordSchema)

export const RewardListSchema = v.pipe(
  v.array(
    v.looseObject({
      id: v.number(),
      name: v.string(),
      icon: v.string(),
    }),
  ),
  v.minLength(1),
)

export const GachaIndexSchema = v.looseObject({
  gachas: v.array(
    v.looseObject({
      slug: v.string(),
      name: v.string(),
      jp_name: v.optional(v.string()),
      en_name: v.string(),
      img: v.string(),
      width: v.union([v.number(), v.string()]),
      height: v.union([v.number(), v.string()]),
      type: v.string(),
      collab: v.boolean(),
      history: v.optional(v.array(v.string())),
    }),
  ),
})

export const CollabIndexSchema = v.looseObject({
  nav: v.array(
    v.looseObject({
      slug: v.string(),
      name: v.string(),
      jp_name: v.string(),
      en_name: v.string(),
      img: v.optional(v.nullable(v.string())),
    }),
  ),
  jp_history: v.array(v.unknown()),
  tw_history: v.array(v.unknown()),
})

const StageCategorySchema = v.looseObject({
  name: v.string(),
  name_jp: v.optional(v.string()),
  name_en: v.optional(v.string()),
  group: v.optional(v.number()),
  maps: v.optional(v.array(v.number())),
  forbid_gold_cpu: v.optional(v.boolean()),
})

export const StageCategoriesSchema = v.looseObject({
  default: v.array(StageCategorySchema),
  official: v.array(StageCategorySchema),
  custom: v.array(StageCategorySchema),
})

export const StageSchemeSchema = v.looseObject({
  lmGrp: v.record(v.string(), v.unknown()),
  grpName: v.array(v.string()),
  conditions: v.record(v.string(), v.unknown()),
  matDrops: v.array(v.number()),
  resetModes: v.array(v.string()),
  fixedLineup: v.record(v.string(), v.unknown()),
  stageTips: v.record(v.string(), v.array(v.string())),
  techNames: v.array(v.string()),
  cannonNames: v.array(v.string()),
  mainChapters: v.array(v.string()),
})

export const UnitsSchemeSchema = v.looseObject({
  rarities: v.array(v.string()),
})

export const ComboRowsSchema = v.array(
  v.tuple([
    v.string(),
    v.number(),
    v.number(),
    v.array(v.tuple([v.number(), v.number()])),
    v.number(),
    v.optional(v.number()),
  ]),
)

export const ComboSchemeSchema = v.looseObject({
  names: v.array(v.string()),
  descriptions: v.array(v.string()),
  values: v.array(v.array(v.union([v.number(), v.string()]))),
  levels: v.array(v.string()),
  requirements: v.record(v.string(), v.string()),
  categories: v.record(v.string(), v.string()),
})

/** Typed convenience wrappers used by stores. */
export const schemas = {
  cats: CatListSchema,
  enemies: EnemyListSchema,
  enemyInstances: EnemyInstanceListSchema,
  translations: TranslationListSchema,
  maps: MapRecordMapSchema,
  stages: StageRecordMapSchema,
  rewards: RewardListSchema,
  gachas: GachaIndexSchema,
  collabs: CollabIndexSchema,
  stageCategories: StageCategoriesSchema,
  stageScheme: StageSchemeSchema,
  unitsScheme: UnitsSchemeSchema,
  comboRows: ComboRowsSchema,
  comboScheme: ComboSchemeSchema,
} as const

export type {
  CollabIndex,
  ComboRow,
  ComboScheme,
  GachaIndexItem,
  MapData,
  Reward,
  StageCategories,
  StageData,
  StageScheme,
}