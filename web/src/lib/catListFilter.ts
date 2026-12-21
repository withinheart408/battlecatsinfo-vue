// Pure listing/filter helpers shared by CatSearchView.vue.
import { compileExpression, joinTokens } from '@/lib/expr'
import { searchCatMatches } from '@/lib/catSearch'
import type { Cat, CatForm } from '@/domain/generated/unit.mjs'

export interface CatRow {
  value: number
  form: CatForm
}

export interface CatQueryMatcherLike {
  matchesForm(form: CatForm): boolean
  scoreForm(form: CatForm): number
  scoreCat(cat: Cat, form: CatForm): number
}

export interface CatFilterCodeState {
  cattypes: string[]
  traits: string[]
  atks: string[]
  abs: string[]
  traitMode: 'AND' | 'OR'
  atkMode: 'AND' | 'OR'
  abilityMode: 'AND' | 'OR'
}

export function buildAutoFilterCode(state: CatFilterCodeState): string {
  const codes: string[] = []
  if (state.cattypes.length) codes.push(state.cattypes.join('||'))
  if (state.traits.length) codes.push(joinTokens(state.traits, state.traitMode))
  if (state.atks.length) codes.push(joinTokens(state.atks, state.atkMode))
  if (state.abs.length) codes.push(joinTokens(state.abs, state.abilityMode))
  return codes.length ? codes.map(code => `(${code})`).join('&&') : '1'
}

export function selectFormsForMode(cats: Cat[], formMode: number): CatForm[] {
  const forms: CatForm[] = []
  switch (formMode) {
    case 0:
      for (const cat of cats) forms.push(...cat.forms)
      break
    case 1:
    case 2:
    case 3:
    case 4:
      for (const cat of cats) {
        const form = cat.forms[formMode - 1]
        if (form) forms.push(form)
      }
      break
    case 5:
      for (const cat of cats) {
        const form = cat.forms[cat.forms.length - 1]
        if (form) forms.push(form)
      }
      break
  }
  return forms
}

export function filterAndRankCatRows(
  results: CatRow[],
  query: string,
  formSelect: number,
  matcher: CatQueryMatcherLike,
): CatRow[] {
  const uniqueCats: Cat[] = []
  const seen = new Set<number>()
  for (const row of results) {
    const cat = row.form?.base
    if (!cat || seen.has(cat.id)) continue
    seen.add(cat.id)
    uniqueCats.push(cat)
  }
  const matches = searchCatMatches(uniqueCats, query)
  const matchById = new Map(matches.map(match => [match.cat.id, match]))
  const matched = results.filter(row => {
    const cat = row.form?.base
    const hit = cat ? matchById.get(cat.id) : undefined
    if (!hit) return false
    if (formSelect === 0) {
      return hit.direct ? matcher.matchesForm(row.form) : true
    }
    return true
  })

  const scoreRow = (row: CatRow): number => {
    const hit = matchById.get(row.form.base.id)
    if (!hit) return 0
    if (hit.related) return hit.score
    return formSelect === 0
      ? matcher.scoreForm(row.form)
      : matcher.scoreCat(row.form.base, row.form)
  }
  return matched
    .map((row, index) => ({ row, index, score: scoreRow(row) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(item => item.row)
}

export function rankCatRowsBySort(forms: CatForm[], sortCode: string): CatRow[] {
  const fn = compileExpression(sortCode)
  return forms
    .map(form => {
      const value = fn(form) as unknown
      const numeric = typeof value === 'number' ? value : Number(value)
      return { value: Number.isFinite(numeric) ? numeric : 0, form }
    })
    .sort((a, b) => b.value - a.value)
}