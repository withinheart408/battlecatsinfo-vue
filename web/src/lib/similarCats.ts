// Lightweight content-based similarity for cats: stats at max level plus
// ability set, target traits, attack style and rarity.
import { units_scheme } from '@/domain/generated/unit.mjs'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'

export interface SimilarStats {
  hp: number
  atk: number
  dps: number
  range: number
  speed: number
  attackF: number
  price: number
  cd: number
  kb: number
}

export interface SharedAbility {
  abNo: number
  name: string
}

export interface SimilarCatMatch {
  cat: Cat
  form: CatForm
  formIndex: number
  level: number
  score: number
  reasons: string[]
  sharedAbilities: SharedAbility[]
  stats: SimilarStats
}

interface Features {
  stats: SimilarStats
  abilityIds: number[]
  trait: number
  atkType: number
  rarity: number
}

const STAT_WEIGHTS: Array<[keyof SimilarStats, number, string]> = [
  ['hp', 0.14, 'HP 相近'],
  ['atk', 0.08, '攻擊力相近'],
  ['dps', 0.22, 'DPS 相近'],
  ['range', 0.14, '射程相近'],
  ['speed', 0.09, '跑速相近'],
  ['attackF', 0.08, '攻擊週期相近'],
  ['price', 0.1, '價格相近'],
  ['cd', 0.04, '生產時間相近'],
  ['kb', 0.03, 'KB 相近'],
]
const ABILITY_WEIGHT = 0.25
const TRAIT_WEIGHT = 0.08
const ATK_TYPE_WEIGHT = 0.05
const RARITY_WEIGHT = 0.04
const WEIGHT_TOTAL =
  STAT_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0) +
  ABILITY_WEIGHT +
  TRAIT_WEIGHT +
  ATK_TYPE_WEIGHT +
  RARITY_WEIGHT

function abilityName(abNo: number): string {
  const names = units_scheme?.abilities?.short_names as Record<string, string> | undefined
  return names?.[String(abNo)] ?? `能力 ${abNo}`
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value))
}

/** Log-ratio similarity: 1 for identical, ~0.67 for 2x, 0 at 8x difference. */
function logSimilarity(a: number, b: number): number {
  if (a <= 0 && b <= 0) return 1
  if (a <= 0 || b <= 0) return 0
  return clamp01(1 - Math.abs(Math.log(a / b)) / Math.log(8))
}

function jaccardSets(a: number[], b: number[]): number {
  const left = new Set(a)
  const right = new Set(b)
  if (!left.size && !right.size) return 1
  let overlap = 0
  for (const value of left) if (right.has(value)) overlap++
  const union = left.size + right.size - overlap
  return union ? overlap / union : 1
}

function jaccardMasks(a: number, b: number): number {
  const left = Number(a) || 0
  const right = Number(b) || 0
  if (!left && !right) return 1
  let overlap = 0
  let union = 0
  for (let bit = 1; bit <= 0x10000; bit <<= 1) {
    const la = Boolean(left & bit)
    const rb = Boolean(right & bit)
    if (la || rb) union++
    if (la && rb) overlap++
  }
  return union ? overlap / union : 1
}

function maxLevelForm(cat: Cat, wantedIndex: number): { form: CatForm; formIndex: number; level: number } {
  const formIndex = Math.min(Math.max(wantedIndex, 0), Math.max(cat.forms.length - 1, 0))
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

function featuresOf(form: CatForm, rarity: number): Features {
  const abilityIds = Object.keys(form.ab ?? {}).map(Number).filter(Number.isFinite).sort((a, b) => a - b)
  return {
    stats: {
      hp: Number(form.hp) || 0,
      atk: Number(form.atkm) || 0,
      dps: Number(form.dps) || 0,
      range: Number(form.range) || 0,
      speed: Number(form.speed) || 0,
      attackF: Number(form.attackF) || 0,
      price: Number(form.price) || 0,
      cd: Number(form.cd) || 0,
      kb: Number(form.kb) || 0,
    },
    abilityIds,
    trait: Number(form.trait) || 0,
    atkType: Number(form.atkType) || 0,
    rarity,
  }
}

function scorePair(target: Features, candidate: Features): {
  score: number
  sharedAbilities: SharedAbility[]
  component: Record<string, number>
} {
  const sharedIds = target.abilityIds.filter(id => candidate.abilityIds.includes(id))
  const components: Record<string, number> = {
    ability: jaccardSets(target.abilityIds, candidate.abilityIds),
    trait: jaccardMasks(target.trait, candidate.trait),
    atkType: jaccardMasks(target.atkType, candidate.atkType),
    rarity: target.rarity === candidate.rarity ? 1 : 0,
  }
  let weighted = components.ability * ABILITY_WEIGHT +
    components.trait * TRAIT_WEIGHT +
    components.atkType * ATK_TYPE_WEIGHT +
    components.rarity * RARITY_WEIGHT
  for (const [key, weight] of STAT_WEIGHTS) {
    const similarity = logSimilarity(target.stats[key], candidate.stats[key])
    components[key] = similarity
    weighted += similarity * weight
  }
  const score = Math.round(clamp01(weighted / WEIGHT_TOTAL) * 100)
  const sharedAbilities = sharedIds.map(abNo => ({ abNo, name: abilityName(abNo) }))
  return { score, sharedAbilities, component: components }
}

function buildReasons(match: {
  sharedAbilities: SharedAbility[]
  component: Record<string, number>
  targetTrait: number
  candidateTrait: number
  sameRarity: boolean
}): string[] {
  const reasons: string[] = []
  const shared = match.sharedAbilities
  if (shared.length) {
    const names = shared.slice(0, 2).map(item => item.name).join('、')
    reasons.push(shared.length > 2 ? `共同能力：${names} 等 ${shared.length} 項` : `共同能力：${names}`)
  }
  if (match.sameRarity) reasons.push('同稀有度')
  if (match.targetTrait && match.targetTrait === match.candidateTrait) reasons.push('攻擊對象相同')
  else if (match.component.trait >= 0.5 && match.component.trait < 1) reasons.push('攻擊對象相近')
  for (const [key, , label] of STAT_WEIGHTS) {
    if (reasons.length >= 4) break
    if ((match.component[key] ?? 0) >= 0.8) reasons.push(label)
  }
  return reasons.slice(0, 4)
}

export interface SimilarCatsOptions {
  limit?: number
  /** Optional ids to omit (e.g. cats already in the compare list). */
  excludeIds?: number[]
}

export function findSimilarCats(
  cats: Cat[],
  targetId: number,
  targetFormIndex = 0,
  options: SimilarCatsOptions = {},
): SimilarCatMatch[] {
  const target = cats.find(cat => cat.id === targetId)
  if (!target || !target.forms.length) return []
  const limit = options.limit ?? 12
  const excluded = new Set(options.excludeIds ?? [])
  const targetForm = maxLevelForm(target, targetFormIndex)
  const targetFeatures = featuresOf(targetForm.form, Number(target.rarity) || 0)

  const matches: SimilarCatMatch[] = []
  for (const cat of cats) {
    if (cat.id === targetId) continue
    if (excluded.has(cat.id)) continue
    if (!cat.forms.length) continue
    const picked = maxLevelForm(cat, targetFormIndex)
    const candidateFeatures = featuresOf(picked.form, Number(cat.rarity) || 0)
    const scored = scorePair(targetFeatures, candidateFeatures)
    const reasons = buildReasons({
      sharedAbilities: scored.sharedAbilities,
      component: scored.component,
      targetTrait: targetFeatures.trait,
      candidateTrait: candidateFeatures.trait,
      sameRarity: targetFeatures.rarity === candidateFeatures.rarity,
    })
    matches.push({
      cat,
      form: picked.form,
      formIndex: picked.formIndex,
      level: picked.level,
      score: scored.score,
      reasons,
      sharedAbilities: scored.sharedAbilities,
      stats: candidateFeatures.stats,
    })
  }
  matches.sort((a, b) => b.score - a.score || a.cat.id - b.cat.id)
  return matches.slice(0, limit)
}