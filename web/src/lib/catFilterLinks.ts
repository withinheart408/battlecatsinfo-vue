import { CAT_ABILITY_ITEMS, CAT_TRAIT_ITEMS, type FilterItem } from '@/lib/filters'

export type CatFilterKind = 'ability' | 'trait'

export interface CatFilterLink {
  to: { path: '/cats'; query: Record<string, string> }
  kind: CatFilterKind
  label: string
}

const FILTER_BY_ICON = new Map<string, FilterItem>()
for (const item of [...CAT_TRAIT_ITEMS, ...CAT_ABILITY_ITEMS]) {
  if (item.icon) FILTER_BY_ICON.set(item.icon, item)
}

/** Maps a game ability/trait icon to the matching cat-search filter URL. */
export function catFilterForIcon(icon?: string): CatFilterLink | null {
  const item = icon ? FILTER_BY_ICON.get(icon) : undefined
  if (!item) return null
  const kind: CatFilterKind = item.expr.startsWith('trait&') ? 'trait' : 'ability'
  const query: Record<string, string> = kind === 'trait' ? { traits: item.expr } : { abs: item.expr }
  return { to: { path: '/cats', query }, kind, label: item.label }
}