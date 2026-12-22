/**
 * Helpers for linking to pages of the legacy static build that have not been
 * migrated to the Vue app yet (schedule, ImgCut, DPS graph, ...).
 *
 * The legacy site is deployed next to the Vue app on the same host. Override
 * the base with VITE_LEGACY_ORIGIN at build time when the layout differs.
 */
export function legacyOrigin(): string {
  const env = import.meta.env.VITE_LEGACY_ORIGIN
  if (env) return env.replace(/\/$/, '')
  if (typeof window === 'undefined') return ''
  const { protocol, hostname, port } = window.location
  // Default production layout: Vue app on :11081, legacy site on :11080.
  if (port === '11081') return `${protocol}//${hostname}:11080`
  return ''
}

export function legacyUrl(pathAndQuery: string): string {
  const origin = legacyOrigin()
  return `${origin}${pathAndQuery}`
}

/** True for legacy static pages like `/schedule.html` or `/imgcut.html`. */
export function isLegacyPagePath(path: string): boolean {
  return /\.html?$/i.test(path)
}

/** Vue routes for detail pages that used to live on the legacy site. */
export function unitUrl(id: number | string): string {
  return `/unit?id=${id}`
}

export function enemyUrl(id: number | string, params?: Record<string, string | number>): string {
  const search = new URLSearchParams({ id: String(id) })
  for (const [key, value] of Object.entries(params ?? {})) search.set(key, String(value))
  return `/enemy?${search.toString()}`
}

/** Links for pages/tools that still live on the legacy site. */
export interface LegacyLink {
  label: string
  to: string
  icon?: string
  desc?: string
}

export const LEGACY_LINKS = {
  unit: unitUrl,
  enemy: enemyUrl,
  stage: (s?: string) => `/stage${s ? `?s=${s}` : ''}`,
  schedule: () => legacyUrl('/schedule.html'),
  monthlyQuests: () => legacyUrl('/enemy_stage_search.html'),
  help: () => legacyUrl('/help.html'),
}