import { TextSearcher } from '@/domain/generated/search.mjs'
import { s2tw } from '@/domain/generated/zh_conv_table.mjs'

export interface CatQueryMatcher {
  key: string
  canonicalKey: string
  qid: number | null
  matchesForm: (form: any) => boolean
  matchesCat: (cat: any) => boolean
  /** Relevance score for a single form; 0 means no match. */
  scoreForm: (form: any) => number
  /** Relevance score for a cat (prefers the form that will be displayed). */
  scoreCat: (cat: any, preferredForm?: any) => number
}

const canonicalCharCache = new Map<string, string>()

function canonicalChar(ch: string): string {
  let cached = canonicalCharCache.get(ch)
  if (cached !== undefined) return cached
  let src = s2tw(ch).source
  if (src.startsWith('[') && src.endsWith(']')) src = src.slice(1, -1)
  src = src.replace(/\\(.)/gs, '$1')
  cached = Array.from(src)[0] ?? ch
  canonicalCharCache.set(ch, cached)
  return cached
}

/** Normalize simplified/traditional variants (and case) for ranking comparisons. */
function canonicalText(text: unknown): string {
  let out = ''
  for (const ch of String(text ?? '').toLowerCase()) out += canonicalChar(ch)
  return out
}

/** Score literal substring matching: exact > prefix > substring, then coverage and position. */
function literalScore(text: unknown, q: string, base: number): number {
  if (!text || !q) return 0
  const t = canonicalText(text)
  if (!t) return 0
  const coverage = Math.min(1, q.length / Math.max(t.length, q.length))
  if (t === q) return base + 3200
  if (t.startsWith(q)) return base + 2400 + Math.round(coverage * 500)
  const index = t.indexOf(q)
  if (index < 0) return 0
  return base + Math.round(coverage * 600) - Math.min(index, 50) * 20
}

/** Build the shared name / Japanese name / simplified-traditional / pinyin matcher. */
export function createCatQueryMatcher(raw: string): CatQueryMatcher | null {
  const key = String(raw ?? '').toLowerCase().trim()
  if (!key) return null
  const qid = /^\d+$/.test(key) ? parseInt(key, 10) : null
  const canonicalKey = canonicalText(key)
  const searcher = new TextSearcher(key) as any

  const matchesForm = (form: any): boolean => {
    if (!form) return false
    return (qid !== null && form.id === qid) || !!searcher.search(form)
  }

  const scoreForm = (form: any): number => {
    if (!form) return 0
    if (qid !== null && form.id === qid) return 9000
    const literal = Math.max(
      literalScore(form.name, canonicalKey, 5000),
      literalScore(form.jpName, canonicalKey, 3800),
    )
    if (literal > 0) return literal
    if (!searcher.search(form)) return 0
    // Reached via pinyin (or another matcher hook): keep below every literal match.
    const name = String(form.name ?? '')
    const coverage = Math.min(1, key.length / Math.max(name.length, key.length))
    return 2600 + Math.round(coverage * 400)
  }

  const isExactForm = (form: any): boolean => {
    if (!form) return false
    return canonicalText(form.name) === canonicalKey || canonicalText(form.jpName) === canonicalKey
  }

  const scoreCat = (cat: any, preferredForm?: any): number => {
    if (!cat) return 0
    if (qid !== null && cat.id === qid) return 9000
    const forms: any[] = Array.isArray(cat.forms) ? cat.forms : []
    const display = preferredForm ?? forms[forms.length - 1]
    const direct = display ? scoreForm(display) : 0
    if (direct > 0) return direct
    let best = 0
    let exactEarlier = false
    for (const form of forms) {
      if (form === display) continue
      const score = scoreForm(form)
      if (score > 0 && isExactForm(form)) exactEarlier = true
      best = Math.max(best, score)
    }
    if (best === 0) return 0
    // An exact name of an earlier form (e.g. 坦克貓 → 橡皮貓) still outranks
    // partial matches, while partial earlier-form hits stay below direct hits.
    return exactEarlier ? 6800 : Math.min(best, 2500)
  }

  return {
    key,
    canonicalKey,
    qid,
    matchesForm,
    matchesCat: (cat: any): boolean => {
      if (!cat) return false
      if (qid !== null && cat.id === qid) return true
      return Array.isArray(cat.forms) && cat.forms.some((form: any) => matchesForm(form))
    },
    scoreForm,
    scoreCat,
  }
}

/** Search a cat list ordered by match relevance, optionally capping after ranking. */
export function searchCatList(cats: readonly any[] | null | undefined, raw: string, limit?: number): any[] {
  const matcher = createCatQueryMatcher(raw)
  if (!matcher || !cats) return []
  const scored: { cat: any; score: number; order: number }[] = []
  for (const cat of cats) {
    const forms: any[] = Array.isArray(cat?.forms) ? cat.forms : []
    const score = matcher.scoreCat(cat, forms[forms.length - 1])
    if (score > 0) scored.push({ cat, score, order: scored.length })
  }
  scored.sort((a, b) => b.score - a.score || a.order - b.order)
  const top = limit !== undefined ? scored.slice(0, limit) : scored
  return top.map(item => item.cat)
}