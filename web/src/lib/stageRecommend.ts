// Recommend cats to deploy for a stage based on the enemies that appear in it.
// The scoring is intentionally transparent: trait targeting, special slayer
// abilities, shield breaking, status immunity and range are combined with a
// light max-level stat component, then normalised so the top pick is 100.
import {
  AB_BAIL,
  AB_BARRIER,
  AB_BREAK,
  AB_BSTHUNT,
  AB_CKILL,
  AB_CRIT,
  AB_CURSE,
  AB_DRAIN,
  AB_DSHIELD,
  AB_EKILL,
  AB_EXPLOSION,
  AB_GOOD,
  AB_KB,
  AB_KAIJIN,
  AB_MASSIVE,
  AB_MASSIVES,
  AB_MINIWAVE,
  AB_MINISURGE,
  AB_MK,
  AB_POIATK,
  AB_RESIST,
  AB_RESISTS,
  AB_SAGE,
  AB_SAVAGE,
  AB_SHIELDBREAK,
  AB_SLOW,
  AB_STOP,
  AB_SURGE,
  AB_WARP,
  AB_WAVE,
  AB_WEAK,
  AB_WKILL,
  AB_ZKILL,
  IMU_BOSSWAVE,
  IMU_CURSE,
  IMU_EXPLOSION,
  IMU_KB,
  IMU_SLOW,
  IMU_STOP,
  IMU_SURGE,
  IMU_TOXIC,
  IMU_WARP,
  IMU_WAVE,
  IMU_WEAK,
  TB_ALIEN,
  TB_ANGEL,
  TB_BARON,
  TB_BEAST,
  TB_BLACK,
  TB_DEMON,
  TB_EVA,
  TB_FLOAT,
  TB_INFN,
  TB_KAIJIN,
  TB_METAL,
  TB_RED,
  TB_RELIC,
  TB_SAGE,
  TB_WHITE,
  TB_WITCH,
  TB_ZOMBIE,
  units_scheme,
  type Cat,
  type CatForm,
  type Enemy,
} from '@/domain/generated/unit.mjs'
import type { StageLimit } from '@/lib/stage'

/** Trait bits that can describe a normal enemy (道場塔 is an internal marker). */
const ENEMY_TRAIT_BITS = [
  TB_RED,
  TB_FLOAT,
  TB_BLACK,
  TB_METAL,
  TB_ANGEL,
  TB_ALIEN,
  TB_ZOMBIE,
  TB_RELIC,
  TB_WHITE,
  TB_EVA,
  TB_WITCH,
  TB_DEMON,
  TB_BEAST,
  TB_BARON,
  TB_SAGE,
  TB_KAIJIN,
] as const

const TARGET_TRAIT_MASK = ENEMY_TRAIT_BITS.reduce((mask, bit) => mask | bit, 0)

/** 延遲無效 bit (IMU_DRAIN is not declared in the hand-written unit typings). */
const IMU_DRAIN_MASK = 2048

/** Status cures a cat can bring against an enemy that inflicts them. */
const ENEMY_EFFECTS: Array<{ abNo: number; name: string; imu: number }> = [
  { abNo: AB_STOP, name: '停止', imu: IMU_STOP },
  { abNo: AB_SLOW, name: '減速', imu: IMU_SLOW },
  { abNo: AB_WEAK, name: '降攻', imu: IMU_WEAK },
  { abNo: AB_KB, name: '打飛', imu: IMU_KB },
  { abNo: AB_WARP, name: '傳送', imu: IMU_WARP },
  { abNo: AB_CURSE, name: '詛咒', imu: IMU_CURSE },
  { abNo: AB_POIATK, name: '毒擊', imu: IMU_TOXIC },
  { abNo: AB_WAVE, name: '波動', imu: IMU_WAVE },
  { abNo: AB_MINIWAVE, name: '波動', imu: IMU_WAVE },
  { abNo: AB_SURGE, name: '烈波', imu: IMU_SURGE },
  { abNo: AB_MINISURGE, name: '烈波', imu: IMU_SURGE },
  { abNo: AB_EXPLOSION, name: '爆波', imu: IMU_EXPLOSION },
  { abNo: AB_DRAIN, name: '延遲', imu: IMU_DRAIN_MASK },
]

/** Enemy debuffs a cat can apply; ignored when the enemy is immune to it. */
const CONTROL_ABILITIES: Array<{ abNo: number; name: string; imu: number }> = [
  { abNo: AB_WEAK, name: '降攻', imu: IMU_WEAK },
  { abNo: AB_STOP, name: '停止', imu: IMU_STOP },
  { abNo: AB_SLOW, name: '減速', imu: IMU_SLOW },
  { abNo: AB_KB, name: '打飛', imu: IMU_KB },
  { abNo: AB_WARP, name: '傳送', imu: IMU_WARP },
  { abNo: AB_CURSE, name: '詛咒', imu: IMU_CURSE },
]

/** Slayer abilities that trigger on a special enemy trait rather than form.trait. */
const SPECIAL_KILLERS: Array<{ abNo: number; bit: number; label: string; bonus: number }> = [
  { abNo: AB_WKILL, bit: TB_WITCH, label: '終結魔女', bonus: 36 },
  { abNo: AB_EKILL, bit: TB_EVA, label: '終結使徒', bonus: 36 },
  { abNo: AB_BSTHUNT, bit: TB_BEAST, label: '超獸特效', bonus: 32 },
  { abNo: AB_BAIL, bit: TB_BARON, label: '超生命體特效', bonus: 30 },
  { abNo: AB_SAGE, bit: TB_SAGE, label: '超賢者特效', bonus: 30 },
  { abNo: AB_KAIJIN, bit: TB_KAIJIN, label: '怪人特效', bonus: 30 },
]

export interface StageEnemyRef {
  enemyId: number
  count?: string
  /** Boss marker such as （魔王） or （敵塔） from the stage enemy line. */
  boss?: boolean
  /** Stage enemy line carries the boss shockwave flag. */
  shockwave?: boolean
}

export interface RecommendStageCatsInput {
  cats: Cat[]
  enemies: ReadonlyMap<number, Enemy>
  stageEnemies: StageEnemyRef[]
  /** Active stage restrictions (rarity / cost / fixed allowed or excluded cats). */
  limit?: StageLimit | null
  maxResults?: number
}

export interface RecommendAbilityTag {
  abNo: number
  name: string
}

export interface RecommendedCat {
  cat: Cat
  catId: number
  form: CatForm
  formIndex: number
  level: number
  name: string
  icon: string
  /** Match score relative to the best candidate (best = 100). */
  score: number
  reasons: string[]
  abilityTags: RecommendAbilityTag[]
  stats: {
    hp: number
    atk: number
    dps: number
    range: number
    price: number
  }
}

export interface StageRecommendProfile {
  traits: { bit: number; name: string; shortName: string; count: number }[]
  effects: string[]
}

export interface StageRecommendResult {
  profile: StageRecommendProfile
  items: RecommendedCat[]
}

interface EnemyPlan {
  enemy: Enemy
  weight: number
  shockwave: boolean
  effectNames: string[]
  hasBarrier: boolean
  hasDemonShield: boolean
}

function traitIndex(bit: number): number {
  return Math.round(Math.log2(bit))
}

function traitName(bit: number): string {
  const names = units_scheme?.traits?.names as string[] | undefined
  return names?.[traitIndex(bit)] ?? `屬性 ${traitIndex(bit) + 1}`
}

function traitShortName(bit: number): string {
  const names = units_scheme?.traits?.short_names as string[] | undefined
  return names?.[traitIndex(bit)] ?? traitName(bit)
}

function abilityShortName(abNo: number): string {
  const names = units_scheme?.abilities?.short_names as Record<string, string> | undefined
  return names?.[String(abNo)] ?? `能力 ${abNo}`
}

function hasAb(form: CatForm, abNo: number): boolean {
  return Boolean(form.ab && Object.hasOwn(form.ab, abNo))
}

function hasEnemyAb(enemy: Enemy, abNo: number): boolean {
  return Boolean(enemy.ab && Object.hasOwn(enemy.ab, abNo))
}

function enemyTrait(enemy: Enemy): number {
  return Number(enemy.trait) || 0
}

function enemyImu(enemy: Enemy): number {
  return Number(enemy.imu) || 0
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

function maxLevelForm(cat: Cat): { form: CatForm; formIndex: number; level: number } {
  const formIndex = Math.max(cat.forms.length - 1, 0)
  const level = Math.min(60, Math.max(1, Number(cat.maxLevel) || 60))
  const raw = cat.forms[formIndex]
  let form = raw
  try {
    form = raw.clone() as CatForm
    form.level = level
  } catch {
    // Fall back to the cached form when cloning is unavailable.
  }
  return { form, formIndex, level }
}

function passesStageLimit(cat: Cat, form: CatForm, limit: StageLimit | null | undefined): boolean {
  if (!limit) return true
  if (limit.rare) {
    const rarity = Number(cat.rarity) || 0
    if (!(limit.rare & (1 << rarity))) return false
  }
  const price = Number(form.price) || 0
  if (limit.min && price < limit.min) return false
  if (limit.max && price > limit.max) return false
  const group = limit.group
  if (group && group[1].length) {
    const listed = group[1].includes(cat.id)
    if (group[0] === 2 ? listed : !listed) return false
  }
  return true
}

function buildEnemyPlans(
  enemies: ReadonlyMap<number, Enemy>,
  stageEnemies: StageEnemyRef[],
): { plans: EnemyPlan[]; profile: StageRecommendProfile } {
  const merged = new Map<number, { weight: number; shockwave: boolean }>()
  for (const ref of stageEnemies) {
    const enemy = enemies.get(ref.enemyId)
    if (!enemy) continue
    let weight = 1
    if (ref.boss) weight += 0.5
    if (ref.count === '1') weight += 0.25
    // Metal enemies are a hard gear check; give them extra weight so a crit
    // or metal-killer pick is not buried under generalists.
    if (enemyTrait(enemy) & TB_METAL) weight *= 4
    const prev = merged.get(ref.enemyId)
    if (prev) {
      prev.weight = Math.max(prev.weight, weight)
      prev.shockwave = prev.shockwave || Boolean(ref.shockwave)
    } else {
      merged.set(ref.enemyId, { weight, shockwave: Boolean(ref.shockwave) })
    }
  }

  const traitCounts = new Map<number, number>()
  const effectNames: string[] = []
  const plans: EnemyPlan[] = []
  const pushEffect = (name: string) => {
    if (!effectNames.includes(name)) effectNames.push(name)
  }

  for (const [enemyId, meta] of merged) {
    const enemy = enemies.get(enemyId)!
    const traits = enemyTrait(enemy)
    for (const bit of ENEMY_TRAIT_BITS) {
      if (traits & bit) traitCounts.set(bit, (traitCounts.get(bit) ?? 0) + 1)
    }
    const effects: string[] = []
    for (const effect of ENEMY_EFFECTS) {
      if (hasEnemyAb(enemy, effect.abNo)) {
        if (!effects.includes(effect.name)) effects.push(effect.name)
        pushEffect(effect.name)
      }
    }
    const hasBarrier = hasEnemyAb(enemy, AB_BARRIER)
    const hasDemonShield = hasEnemyAb(enemy, AB_DSHIELD)
    if (hasBarrier) pushEffect('護盾')
    if (hasDemonShield) pushEffect('惡魔盾')
    if (meta.shockwave) {
      effects.push('魔王震波')
      pushEffect('魔王震波')
    }
    plans.push({
      enemy,
      weight: meta.weight,
      shockwave: meta.shockwave,
      effectNames: effects,
      hasBarrier,
      hasDemonShield,
    })
  }

  const traits = [...traitCounts.entries()]
    .map(([bit, count]) => ({
      bit,
      name: traitName(bit),
      shortName: traitShortName(bit),
      count,
    }))
    .sort((a, b) => b.count - a.count || a.bit - b.bit)

  return { plans, profile: { traits, effects: effectNames } }
}

interface MatchScore {
  raw: number
  reasons: ReasonHit[]
  abilityTags: RecommendAbilityTag[]
}

interface ReasonHit {
  text: string
  priority: number
}

function scoreAgainstEnemy(form: CatForm, plan: EnemyPlan): MatchScore {
  const enemy = plan.enemy
  const traits = enemyTrait(enemy)
  const imu = enemyImu(enemy)
  const reasons: ReasonHit[] = []
  const abilityTags: RecommendAbilityTag[] = []
  const addReason = (text: string, priority: number) => {
    if (!reasons.some(item => item.text === text)) reasons.push({ text, priority })
  }
  const addAbility = (abNo: number) => {
    if (!abilityTags.some(tag => tag.abNo === abNo)) {
      abilityTags.push({ abNo, name: abilityShortName(abNo) })
    }
  }

  let raw = 0

  /* -------- trait-targeted abilities (善攻 / 大傷 / 耐打 / 控場) -------- */
  const matchedTraitMask = Number(form.trait) & traits & TARGET_TRAIT_MASK
  if (matchedTraitMask) {
    let hit = 0
    let damageAb: number | null = null
    if (hasAb(form, AB_MASSIVES)) {
      hit += 34
      damageAb = AB_MASSIVES
    } else if (hasAb(form, AB_MASSIVE)) {
      hit += 26
      damageAb = AB_MASSIVE
    } else if (hasAb(form, AB_GOOD)) {
      hit += 18
      damageAb = AB_GOOD
    }
    if (damageAb !== null) addAbility(damageAb)

    let tankAb: number | null = null
    if (hasAb(form, AB_RESISTS)) {
      hit += 16
      tankAb = AB_RESISTS
    } else if (hasAb(form, AB_RESIST)) {
      hit += 11
      tankAb = AB_RESIST
    }
    if (tankAb !== null) addAbility(tankAb)

    const controlUsed: number[] = []
    for (const control of CONTROL_ABILITIES) {
      if (!hasAb(form, control.abNo)) continue
      if (imu & control.imu) continue
      hit += 6
      controlUsed.push(control.abNo)
      addAbility(control.abNo)
      addReason(`${control.name}控場`, 3)
    }
    if (hit === 0) hit = 4

    const traitBits = ENEMY_TRAIT_BITS.filter(bit => matchedTraitMask & bit)
    const traitText = traitBits.slice(0, 3).map(traitShortName).join('・')
    if (damageAb !== null || tankAb !== null) {
      addReason(`克制 ${traitText}`, 2)
    } else if (controlUsed.length) {
      addReason(`應對 ${traitText}`, 3)
    }
    raw += Math.min(hit, 50)
  }

  /* -------- special slayer abilities (independent of form.trait) -------- */
  for (const killer of SPECIAL_KILLERS) {
    if (!hasAb(form, killer.abNo) || !(traits & killer.bit)) continue
    raw += killer.bonus
    addAbility(killer.abNo)
    addReason(killer.label, 1)
  }
  if (hasAb(form, AB_ZKILL) && traits & TB_ZOMBIE) {
    raw += 14
    addAbility(AB_ZKILL)
    addReason('終結不死', 2)
  } else if (hasAb(form, AB_CKILL) && traits & TB_ZOMBIE) {
    raw += 6
    addAbility(AB_CKILL)
    addReason('靈魂攻擊', 3)
  }

  /* -------- shields and metal enemies -------- */
  if (plan.hasBarrier && hasAb(form, AB_BREAK)) {
    raw += 8
    addAbility(AB_BREAK)
    addReason('破壞護盾', 2)
  }
  if (plan.hasDemonShield && hasAb(form, AB_SHIELDBREAK)) {
    raw += 10
    addAbility(AB_SHIELDBREAK)
    addReason('破壞惡魔盾', 2)
  }
  if (traits & TB_METAL) {
    if (hasAb(form, AB_MK)) {
      raw += 30
      addAbility(AB_MK)
      addReason('鋼鐵殺手', 1)
    } else if (hasAb(form, AB_CRIT)) {
      raw += 18
      addAbility(AB_CRIT)
      addReason('暴擊', 2)
    } else {
      // Ordinary attacks barely scratch metal enemies.
      raw = Math.min(raw, 5)
    }
  }

  /* -------- enemy debuffs that this cat is immune to -------- */
  let immuneBonus = 0
  for (const effect of ENEMY_EFFECTS) {
    if (!plan.effectNames.includes(effect.name)) continue
    if (!(Number(form.imu) & effect.imu)) continue
    if (immuneBonus === 0) addReason(`${effect.name}無效`, 3)
    if (immuneBonus < 9) immuneBonus += 3
  }
  if (plan.shockwave && Number(form.imu) & IMU_BOSSWAVE) {
    addReason('魔王震波無效', 3)
    if (immuneBonus < 9) immuneBonus += 3
  }
  raw += Math.min(immuneBonus, 9)

  /* -------- range advantage -------- */
  const range = Number(form.range) || 0
  const enemyRange = Number(enemy.range) || 0
  if (enemyRange > 0 && range > enemyRange + 30) {
    raw += 3
    addReason('射程壓制', 4)
  }

  return { raw, reasons, abilityTags }
}

/** Minimum max-level base DPS for non-control cats to be recommended at all. */
export const MIN_RECOMMEND_DPS = 3000

/**
 * Abilities that make a cat a damage/carry pick. A cat with one of these is
 * not treated as a dedicated control unit even if it also has a control effect.
 */
const NON_CONTROL_ABILITIES = [
  AB_GOOD,
  AB_MASSIVE,
  AB_MASSIVES,
  AB_SAVAGE,
  AB_CRIT,
  AB_MK,
  AB_WKILL,
  AB_EKILL,
  AB_BSTHUNT,
  AB_BAIL,
  AB_SAGE,
  AB_KAIJIN,
  AB_ZKILL,
]

/**
 * A dedicated control unit relies on status effects (停止／減速／降攻／打飛／傳送／詛咒)
 * against its target traits and has no damage-amplifying or slayer ability.
 * Their DPS is not representative of their value, so DPS is ignored for them.
 */
export function isControlSpecialist(form: CatForm): boolean {
  if (!(Number(form.trait) & TARGET_TRAIT_MASK)) return false
  if (!CONTROL_ABILITIES.some(control => hasAb(form, control.abNo))) return false
  return !NON_CONTROL_ABILITIES.some(abNo => hasAb(form, abNo))
}

function powerScore(form: CatForm, controlSpecialist: boolean): number {
  const hpScore = clamp01((Math.log10(Math.max(1, Number(form.hp) || 0)) - 3.8) / 1.6)
  if (controlSpecialist) {
    // DPS is ignored for dedicated control cats; use a neutral DPS term so
    // their ranking comes from control matchups and survivability.
    return 8 + 13 + 8 * hpScore
  }
  const dps = Number(form.dps) || 0
  // DPS is the dominant stat: 3,000 → 0, 25,000+ → 1 on a log scale.
  const dpsScore = clamp01(
    (Math.log10(Math.max(1, dps)) - Math.log10(3000)) / (Math.log10(25000) - Math.log10(3000)),
  )
  return 8 + 26 * dpsScore + 8 * hpScore
}

const MAX_REASONS = 5

/**
 * Rank cats for the given stage enemies. Returns an empty list when there are
 * no resolvable enemies; otherwise the best match is scored 100.
 */
export function recommendStageCats(input: RecommendStageCatsInput): StageRecommendResult {
  const { cats, enemies, stageEnemies, limit, maxResults = 12 } = input
  const { plans, profile } = buildEnemyPlans(enemies, stageEnemies)
  if (!plans.length || !cats.length) return { profile, items: [] }

  const totalWeight = plans.reduce((sum, plan) => sum + plan.weight, 0) || 1

  interface Candidate {
    cat: Cat
    form: CatForm
    formIndex: number
    level: number
    rawScore: number
    reasons: ReasonHit[]
    abilityTags: RecommendAbilityTag[]
    stats: RecommendedCat['stats']
  }

  const candidates: Candidate[] = []
  for (const cat of cats) {
    if (!cat.forms?.length) continue
    const { form, formIndex, level } = maxLevelForm(cat)
    if (!passesStageLimit(cat, form, limit)) continue

    const stats = {
      hp: Math.floor(Number(form.hp) || 0),
      atk: Math.floor(Number(form.atkm) || 0),
      dps: Math.floor(Number(form.dps) || 0),
      range: Number(form.range) || 0,
      price: Number(form.price) || 0,
    }
    // Low-DPS picks are rarely useful even with a perfect matchup, unless
    // this cat is a dedicated control unit (DPS is ignored for those).
    const controlSpecialist = isControlSpecialist(form)
    if (!controlSpecialist && stats.dps < MIN_RECOMMEND_DPS) continue

    let weightedSum = 0
    let coveredWeight = 0
    const reasonMap = new Map<string, ReasonHit>()
    const abilityTags: RecommendAbilityTag[] = []
    for (const plan of plans) {
      const matched = scoreAgainstEnemy(form, plan)
      weightedSum += matched.raw * plan.weight
      if (matched.raw >= 12) coveredWeight += plan.weight
      for (const reason of matched.reasons) {
        const prev = reasonMap.get(reason.text)
        if (!prev || reason.priority < prev.priority) reasonMap.set(reason.text, reason)
      }
      for (const tag of matched.abilityTags) {
        if (!abilityTags.some(item => item.abNo === tag.abNo)) abilityTags.push(tag)
      }
    }

    const averageMatch = weightedSum / totalWeight
    const coverage = coveredWeight / totalWeight
    const rawScore = averageMatch + coverage * 10 + powerScore(form, controlSpecialist)

    const reasons = [...reasonMap.values()]
      .sort((a, b) => a.priority - b.priority)
      .slice(0, MAX_REASONS)
    candidates.push({
      cat,
      form,
      formIndex,
      level,
      rawScore,
      reasons,
      abilityTags,
      stats,
    })
  }

  if (!candidates.length) return { profile, items: [] }
  candidates.sort((a, b) => b.rawScore - a.rawScore || a.cat.id - b.cat.id)
  const topScore = candidates[0].rawScore || 1

  const items: RecommendedCat[] = candidates.slice(0, Math.max(0, maxResults)).map(candidate => ({
    cat: candidate.cat,
    catId: candidate.cat.id,
    form: candidate.form,
    formIndex: candidate.formIndex,
    level: candidate.level,
    name: candidate.form.name || candidate.form.jpName || `#${candidate.cat.id}`,
    icon: candidate.form.icon,
    score: Math.max(1, Math.round((candidate.rawScore / topScore) * 100)),
    reasons: candidate.reasons.map(reason => reason.text),
    abilityTags: candidate.abilityTags,
    stats: candidate.stats,
  }))

  return { profile, items }
}