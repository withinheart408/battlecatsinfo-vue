/**
 * Helpers for linking to pages of the legacy static build that have not been
 * migrated to the Vue app yet (schedule, unit detail, enemy detail, ...).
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

/** True for legacy static pages like `/unit.html?id=1` or `/schedule.html`. */
export function isLegacyPagePath(path: string): boolean {
  return /\.html?$/i.test(path)
}

/** Links for pages/tools that still live on the legacy site. */
export interface LegacyLink {
  label: string
  to: string
  icon?: string
  desc?: string
}

export const LEGACY_LINKS = {
  unit: (id: number | string) => legacyUrl(`/unit.html?id=${id}`),
  enemy: (id: number | string) => legacyUrl(`/enemy.html?id=${id}`),
  stage: (s?: string) => `/stage${s ? `?s=${s}` : ''}`,
  schedule: () => legacyUrl('/schedule.html'),
  monthlyQuests: () => legacyUrl('/enemy_stage_search.html'),
  help: () => legacyUrl('/help.html'),
}