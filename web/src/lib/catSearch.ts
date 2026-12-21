import { TextSearcher } from '@/domain/generated/search.mjs'

export interface CatQueryMatcher {
  key: string
  qid: number | null
  matchesForm: (form: any) => boolean
  matchesCat: (cat: any) => boolean
}

/** Build the shared name / Japanese name / simplified-traditional / pinyin matcher. */
export function createCatQueryMatcher(raw: string): CatQueryMatcher | null {
  const key = String(raw ?? '').toLowerCase().trim()
  if (!key) return null
  const qid = /^\d+$/.test(key) ? parseInt(key, 10) : null
  const searcher = new TextSearcher(key) as any
  const matchesForm = (form: any): boolean => {
    if (!form) return false
    return (qid !== null && form.id === qid) || !!searcher.search(form)
  }
  return {
    key,
    qid,
    matchesForm,
    matchesCat: (cat: any): boolean => {
      if (!cat) return false
      if (qid !== null && cat.id === qid) return true
      return Array.isArray(cat.forms) && cat.forms.some((form: any) => !!searcher.search(form))
    },
  }
}

/** Search a cat list with the shared matcher, optionally capping the number of hits. */
export function searchCatList(cats: readonly any[] | null | undefined, raw: string, limit?: number): any[] {
  const matcher = createCatQueryMatcher(raw)
  if (!matcher || !cats) return []
  const out: any[] = []
  for (const cat of cats) {
    if (!matcher.matchesCat(cat)) continue
    out.push(cat)
    if (limit !== undefined && out.length >= limit) break
  }
  return out
}