import { describe, expect, it } from 'vitest'
import { optImage, optSrcset } from '@/lib/images'

describe('optimized image URLs', () => {
  it('rewrites local PNG paths to versioned WebP', () => {
    expect(optImage('/img/u/358/2.png')).toBe('/img-opt/v1/u/358/2.webp')
    expect(optImage('/img/r/0.png')).toBe('/img-opt/v1/r/0.webp')
    expect(optImage('/img/b/ancient_eggs.png')).toBe('/img-opt/v1/b/ancient_eggs.webp')
  })

  it('picks the smallest variant covering the requested width', () => {
    expect(optImage('/img/i/o/gacha.png', 68)).toBe('/img-opt/v1/i/o/gacha@160.webp')
    expect(optImage('/img/i/o/gacha.png', 160)).toBe('/img-opt/v1/i/o/gacha@160.webp')
    expect(optImage('/img/i/o/gacha.png', 161)).toBe('/img-opt/v1/i/o/gacha@320.webp')
    expect(optImage('/img/i/o/gacha.png', 640)).toBe('/img-opt/v1/i/o/gacha@640.webp')
    expect(optImage('/img/i/o/gacha.png', 1280)).toBe('/img-opt/v1/i/o/gacha.webp')
  })

  it('leaves external and non-PNG URLs untouched', () => {
    expect(optImage('https://i.imgur.com/abc.png')).toBe('https://i.imgur.com/abc.png')
    expect(optImage('https://i.imgur.com/abc.png', 160)).toBe('https://i.imgur.com/abc.png')
    expect(optImage('/uni.png')).toBe('/uni.png')
    expect(optImage('/img/icon.svg')).toBe('/img/icon.svg')
    expect(optImage('')).toBe('')
  })

  it('builds responsive srcset only for local PNGs', () => {
    expect(optSrcset('https://i.imgur.com/abc.png')).toBe('')
    expect(optSrcset('/uni.png')).toBe('')
    expect(optSrcset('/img/b/ancient_eggs.png')).toBe(
      '/img-opt/v1/b/ancient_eggs@160.webp 160w, ' +
        '/img-opt/v1/b/ancient_eggs@320.webp 320w, ' +
        '/img-opt/v1/b/ancient_eggs@640.webp 640w',
    )
  })
})