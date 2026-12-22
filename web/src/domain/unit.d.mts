// Hand-written type declarations for the synced template/js/unit.mjs.
// The implementation lives in the legacy repo and is imported unchanged.

export const ATK_SINGLE: number
export const ATK_RANGE: number
export const ATK_LD: number
export const ATK_OMNI: number
export const ATK_KB_REVENGE: number

export const TB_RED: number
export const TB_FLOAT: number
export const TB_BLACK: number
export const TB_METAL: number
export const TB_ANGEL: number
export const TB_ALIEN: number
export const TB_ZOMBIE: number
export const TB_RELIC: number
export const TB_WHITE: number
export const TB_EVA: number
export const TB_WITCH: number
export const TB_DEMON: number
export const TB_INFN: number
export const TB_BEAST: number
export const TB_BARON: number
export const TB_SAGE: number
export const TB_KAIJIN: number
export const TB_LAST: number
export const TRAIT_ALL: number
export const TRAIT_NO_TREASURE: number
export const TRAIT_TREASURE: number

export const AB_STRENGTHEN: number
export const AB_SURVIVE: number
export const AB_ATKBASE: number
export const AB_CRIT: number
export const AB_ZKILL: number
export const AB_CKILL: number
export const AB_BREAK: number
export const AB_SHIELDBREAK: number
export const AB_SAVAGE: number
export const AB_BOUNTY: number
export const AB_METALIC: number
export const AB_MINIWAVE: number
export const AB_WAVE: number
export const AB_MINISURGE: number
export const AB_SURGE: number
export const AB_WAVES: number
export const AB_BAIL: number
export const AB_BSTHUNT: number
export const AB_WKILL: number
export const AB_EKILL: number
export const AB_WEAK: number
export const AB_STOP: number
export const AB_SLOW: number
export const AB_ONLY: number
export const AB_GOOD: number
export const AB_RESIST: number
export const AB_RESISTS: number
export const AB_MASSIVE: number
export const AB_MASSIVES: number
export const AB_KB: number
export const AB_WARP: number
export const AB_IMUATK: number
export const AB_CURSE: number
export const AB_BURROW: number
export const AB_REVIVE: number
export const AB_POIATK: number
export const AB_SUICIDE: number
export const AB_BARRIER: number
export const AB_DSHIELD: number
export const AB_COUNTER: number
export const AB_DEATHSURGE: number
export const AB_SAGE: number
export const AB_SUMMON: number
export const AB_MK: number
export const AB_EXPLOSION: number
export const AB_KAIJIN: number
export const AB_DRAIN: number
export const AB_SHORTENED_CD: number
export const AB_DEBUF_UP: number

export const RES_WEAK: number
export const RES_STOP: number
export const RES_SLOW: number
export const RES_KB: number
export const RES_WAVE: number
export const RES_SURGE: number
export const RES_CURSE: number
export const RES_TOXIC: number
export const RES_WARP: number

export const IMU_WAVE: number
export const IMU_STOP: number
export const IMU_SLOW: number
export const IMU_KB: number
export const IMU_SURGE: number
export const IMU_WEAK: number
export const IMU_WARP: number
export const IMU_CURSE: number
export const IMU_TOXIC: number
export const IMU_BOSSWAVE: number
export const IMU_EXPLOSION: number

export const units_scheme: Record<string, any>
export const catEnv: any

export class CatEnv {
  constructor(options: { treasures: number[] })
  [key: string]: any
}

export class Cat {
  constructor(raw: any)
  i: number
  id: number
  info: Record<string, any>
  forms: CatForm[]
  rarity: number
  maxBaseLv: number
  maxPlusLv: number
  maxLevel: number
  getLevelMulti(level: number): number
  [key: string]: any
}

export class CatForm {
  constructor(args: { base: Cat; info: any })
  base: Cat
  name: string
  jpName: string
  desc: string
  icon: string
  hp: number
  atk: number
  dps: number
  kb: number
  range: number
  attackF: number
  speed: number
  price: number
  [key: string]: any
}

export class Enemy {
  constructor(raw: any)
  i: number
  name: string
  jpName: string
  info: Record<string, any>
  [key: string]: any
}

export const CatIdb: any
export const EnemyIdb: any

export function loadCat(id: number): Promise<Cat>
export function loadAllCats(): Promise<Cat[]>
export function loadEnemy(id: number): Promise<Enemy>
export function loadAllEnemies(): Promise<Enemy[]>

export function updateHpBaha(...args: any[]): void
export function updateAtkBaha(...args: any[]): void
export function updateHp(...args: any[]): void
export function updateAtk(...args: any[]): void

export const EFFECTS: any
export const ATK_MULTI_AB: any
export const HP_MULTI_AB: any
export const MULTI_AB: any