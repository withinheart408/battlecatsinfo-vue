import { TextSearcher } from '@/domain/generated/search.mjs'
import { s2tw } from '@/domain/generated/zh_conv_table.mjs'

/** Minimal structural shape shared by generated Cat/CatForm classes and test fixtures. */
export interface CatFormLike {
  id?: number | null
  name?: string | null
  jpName?: string | null
  [key: string]: unknown
}

export interface CatLike {
  id: number
  forms?: readonly CatFormLike[] | null
  info?: Record<string, unknown> | null
  obtn?: unknown
  [key: string]: unknown
}

export interface CatQueryMatcher {
  key: string
  canonicalKey: string
  qid: number | null
  matchesForm: (form: CatFormLike | null | undefined) => boolean
  matchesCat: (cat: CatLike | null | undefined) => boolean
  /** Relevance score for a single form; 0 means no match. */
  scoreForm: (form: CatFormLike | null | undefined) => number
  /** Relevance score for a cat (prefers the form that will be displayed). */
  scoreCat: (cat: CatLike | null | undefined, preferredForm?: CatFormLike) => number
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

function formsOf(cat: CatLike): readonly CatFormLike[] {
  return Array.isArray(cat.forms) ? cat.forms : []
}

/** Build the shared name / Japanese name / simplified-traditional / pinyin matcher. */
export function createCatQueryMatcher(raw: string): CatQueryMatcher | null {
  const key = String(raw ?? '').toLowerCase().trim()
  if (!key) return null
  const qid = /^\d+$/.test(key) ? parseInt(key, 10) : null
  const canonicalKey = canonicalText(key)
  // Matching and ranking both apply simplified/traditional mapping, so keep
  // the regex matcher in sync regardless of the Beta setting.
  const searcher = new TextSearcher(key, { hansCrossSearch: true })

  const matchesForm = (form: CatFormLike | null | undefined): boolean => {
    if (!form) return false
    return (qid !== null && form.id === qid) || !!searcher.search(form)
  }

  const scoreForm = (form: CatFormLike | null | undefined): number => {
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

  const isExactForm = (form: CatFormLike): boolean => {
    return canonicalText(form.name) === canonicalKey || canonicalText(form.jpName) === canonicalKey
  }

  const scoreCat = (cat: CatLike | null | undefined, preferredForm?: CatFormLike): number => {
    if (!cat) return 0
    if (qid !== null && cat.id === qid) return 9000
    const forms = formsOf(cat)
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
    matchesCat: (cat: CatLike | null | undefined): boolean => {
      if (!cat) return false
      if (qid !== null && cat.id === qid) return true
      return formsOf(cat).some(form => matchesForm(form))
    },
    scoreForm,
    scoreCat,
  }
}

/** Spirit units that are summoned by another cat instead of being rolled normally. */
export function isSummonSpirit(cat: CatLike | null | undefined): boolean {
  if (!cat) return false
  const obtn = cat.obtn ?? cat.info?.obtn
  return Array.isArray(obtn) && obtn[0] === '可由貓咪召喚出'
}

interface SummonIndex {
  /** Summoner cat ID → spirit cats it can summon. */
  spiritsByCatId: Map<number, CatLike[]>
}

const summonIndexCache = new WeakMap<object, SummonIndex>()

function getSummonIndex(cats: readonly CatLike[]): SummonIndex {
  const cacheKey = cats as unknown as object
  const cached = summonIndexCache.get(cacheKey)
  if (cached) return cached

  const spiritsByQuotedName = new Map<string, CatLike[]>()
  for (const cat of cats) {
    if (!isSummonSpirit(cat)) continue
    const quotes = new Set<string>()
    for (const form of formsOf(cat)) {
      for (const text of [form?.name, form?.jpName]) {
        for (const match of String(text ?? '').matchAll(/「([^「」]+)」/g)) {
          const quoted = canonicalText(match[1])
          if (quoted) quotes.add(quoted)
        }
      }
    }
    for (const quoted of quotes) {
      const list = spiritsByQuotedName.get(quoted) ?? []
      list.push(cat)
      spiritsByQuotedName.set(quoted, list)
    }
  }

  const spiritsByCatId = new Map<number, CatLike[]>()
  for (const cat of cats) {
    if (isSummonSpirit(cat)) continue
    const related = new Map<number, CatLike>()
    for (const form of formsOf(cat)) {
      for (const text of [form?.name, form?.jpName]) {
        for (const spirit of spiritsByQuotedName.get(canonicalText(text)) ?? []) {
          related.set(spirit.id, spirit)
        }
      }
    }
    if (related.size) spiritsByCatId.set(cat.id, [...related.values()])
  }

  const index = { spiritsByCatId }
  summonIndexCache.set(cacheKey, index)
  return index
}

export interface CatSearchMatch {
  cat: CatLike
  score: number
  order: number
  /** Matched the query by itself (not only pulled in as a summoned spirit). */
  direct: boolean
  /** Score was added or grouped via a summoner → spirit relation. */
  related: boolean
}

/**
 * Search a cat list ordered by relevance. When a summoner matches, its
 * summonable spirit(s) are returned right after it so both pages stay useful.
 */
export function searchCatMatches(
  cats: readonly CatLike[] | null | undefined,
  raw: string,
): CatSearchMatch[] {
  const matcher = createCatQueryMatcher(raw)
  if (!matcher || !cats) return []
  const scored: CatSearchMatch[] = []
  const byId = new Map<number, CatSearchMatch>()
  const orderById = new Map<number, number>()

  for (let index = 0; index < cats.length; index++) {
    const cat = cats[index]
    if (!cat) continue
    orderById.set(cat.id, index)
    const forms = formsOf(cat)
    const score = matcher.scoreCat(cat, forms[forms.length - 1])
    if (score <= 0) continue
    const entry: CatSearchMatch = { cat, score, order: index, direct: true, related: false }
    scored.push(entry)
    byId.set(cat.id, entry)
  }

  // Numeric ID searches stay exact: do not pull in related spirits.
  if (matcher.qid === null && scored.length) {
    const { spiritsByCatId } = getSummonIndex(cats)
    const relatedScores = new Map<number, { spirit: CatLike; score: number }>()
    for (const entry of scored) {
      if (!entry.direct) continue
      for (const spirit of spiritsByCatId.get(entry.cat.id) ?? []) {
        const score = Math.max(1, entry.score - 5)
        const prev = relatedScores.get(spirit.id)
        if (!prev || score > prev.score) relatedScores.set(spirit.id, { spirit, score })
      }
    }
    for (const [id, { spirit, score }] of relatedScores) {
      const existing = byId.get(id)
      if (existing) {
        existing.score = score
        existing.related = true
      } else {
        const entry: CatSearchMatch = {
          cat: spirit,
          score,
          order: orderById.get(id) ?? Number.MAX_SAFE_INTEGER,
          direct: false,
          related: true,
        }
        scored.push(entry)
        byId.set(id, entry)
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || a.order - b.order)
  return scored
}

/** Search a cat list ordered by match relevance, optionally capping after ranking. */
export function searchCatList<T extends CatLike>(
  cats: readonly T[] | null | undefined,
  raw: string,
  limit?: number,
): T[] {
  const matches = searchCatMatches(cats, raw)
  const top = limit !== undefined ? matches.slice(0, limit) : matches
  return top.map(item => item.cat as T)
}