/**
 * Link to the Battle Cats Rolls seed / gacha prediction tool.
 *
 * It runs next to this site on the same host (port 11083, plain HTTP). Keep
 * the hostname dynamic so no server IP is committed; override the whole
 * origin with VITE_ROLLS_ORIGIN when the layout differs.
 */
export const ROLLS_PORT = '11083'

export function rollsOrigin(): string {
  const env = import.meta.env.VITE_ROLLS_ORIGIN
  if (env) return env.replace(/\/$/, '')
  if (typeof window === 'undefined') return ''
  return `http://${window.location.hostname}:${ROLLS_PORT}`
}

export function rollsUrl(): string {
  return `${rollsOrigin()}/`
}