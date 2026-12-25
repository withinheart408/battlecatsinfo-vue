/**
 * Link to the Battle Cats Rolls seed / gacha prediction tool.
 *
 * The Go server is mounted on the same origin by nginx (see
 * `deploy_battlecats_vue.sh`), so the Vue site shares HTTPS and the cat image
 * set with it. Override the origin with VITE_ROLLS_ORIGIN when the layout
 * differs (e.g. local development against a separate port).
 */
export const ROLLS_PATH = '/tracks'

export function rollsOrigin(): string {
  const env = import.meta.env.VITE_ROLLS_ORIGIN
  if (env) return env.replace(/\/$/, '')
  return ''
}

export function rollsUrl(): string {
  return `${rollsOrigin()}${ROLLS_PATH}`
}