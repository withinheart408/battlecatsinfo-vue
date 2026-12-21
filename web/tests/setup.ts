// Serve public/ files to relative fetch('/data/...') calls during unit tests.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const realFetch = globalThis.fetch

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url
  if (url.startsWith('/')) {
    const file = path.join(publicDir, decodeURIComponent(url.split('?')[0]))
    if (fs.existsSync(file)) {
      return new Response(fs.readFileSync(file), {
        status: 200,
        headers: { 'content-type': file.endsWith('.json') ? 'application/json' : 'application/octet-stream' },
      })
    }
    return new Response('not found', { status: 404 })
  }
  return realFetch(input as RequestInfo, init)
}) as typeof fetch