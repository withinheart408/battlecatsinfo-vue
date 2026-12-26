// Integration tests: mount the real router + views against public/data.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { defineComponent, h } from 'vue'
import { routes } from '@/router'

const Root = defineComponent({ render: () => h(RouterView) })
const mountedWrappers: Array<{ unmount: () => void }> = []

async function mountAt(path: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  // Parse like a browser URL so encoded `&` inside a filter expression stays
  // part of the value (e.g. traits=trait%26RED).
  const url = new URL(path, 'http://localhost')
  const query: Record<string, string> = {}
  url.searchParams.forEach((v, k) => {
    if (!(k in query)) query[k] = v
  })
  await router.push({ path: url.pathname, query, hash: url.hash })
  await router.isReady()
  const wrapper = mount(Root, { global: { plugins: [pinia, router] } })
  mountedWrappers.push(wrapper)
  for (let i = 0; i < 6; i++) {
    await flushPromises()
    await new Promise(r => setTimeout(r, 0))
  }
  return { wrapper, router }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  while (mountedWrappers.length) mountedWrappers.pop()!.unmount()
})

describe('views smoke', () => {
  it('cats: honours URL filters and toggles chips back into the URL', async () => {
    const { wrapper, router } = await mountAt('/cats?cattypes=rarity%3D%3D4&traits=trait%26RED&sort=hp')
    expect(wrapper.text()).toContain('共有 115 個結果（共 892 隻貓咪）')

    const rarityGroup = wrapper.findAll('.chip-group')[0]
    const superRare = rarityGroup.findAll('button.chip').find(b => b.text().includes('超激稀有'))!
    expect(superRare.classes()).toContain('active')
    await superRare.trigger('click')
    await flushPromises()
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(rarityGroup.findAll('button.chip').find(b => b.text().includes('超激稀有'))!.classes()).not.toContain('active')
    expect(wrapper.text()).toContain('共 892 隻貓咪')
    expect(wrapper.text()).not.toContain('共有 115 個結果')
    expect(router.currentRoute.value.query.cattypes).toBeUndefined()
    expect(router.currentRoute.value.query.traits).toBe('trait&RED')
    expect(router.currentRoute.value.query.sort).toBe('hp')
  })

  it('cats: name search narrows results on the client', async () => {
    const { wrapper } = await mountAt('/cats?q=' + encodeURIComponent('貓咪') + '&form=5')
    expect(wrapper.text()).toContain('共有 87 個結果（共 892 隻貓咪）')
  })

  it('enemies: renders the full catalogue and respects trait filter', async () => {
    const { wrapper } = await mountAt('/enemies?traits=trait%26RED&sort=hp')
    expect(wrapper.text()).toContain('共有 59 個結果（共 804 個敵人）')
  })

  it('cat detail: renders migrated stat tables, talents and extras', async () => {
    const { wrapper } = await mountAt('/unit?id=9')
    const text = wrapper.text()
    expect(text).toContain('女優貓')
    expect(text).not.toContain('載入貓咪資料中')
    expect(text).toContain('本能解放')
    expect(text).toContain('消耗NP一覽')
    expect(text).toContain('三階本能完全升滿的數值表格')
    expect(text).toContain('其他資訊')
  })

  it('cat detail: switches forms in place via hero icons and tabs, and restores ?form= deep links', async () => {
    const { wrapper, router } = await mountAt('/unit?id=9')
    const tabs = wrapper.findAll('.form-tab')
    expect(tabs).toHaveLength(3)
    expect(tabs[0].classes()).toContain('active')
    const formSections = () => wrapper.findAll('section[id^="form-"]')
    expect(formSections()).toHaveLength(3)
    expect(formSections()[0].attributes('style') ?? '').not.toContain('display: none')
    expect(formSections()[2].attributes('style')).toContain('display: none')

    await wrapper.findAll('button.hero-icon-item')[2].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.form).toBe('3')
    expect(tabs[2].classes()).toContain('active')
    expect(formSections()[2].attributes('style') ?? '').not.toContain('display: none')
    expect(formSections()[0].attributes('style')).toContain('display: none')

    await tabs[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.form).toBeUndefined()
    expect(tabs[0].classes()).toContain('active')

    const deepLink = await mountAt('/unit?id=9&form=3')
    expect(deepLink.wrapper.findAll('.form-tab')[2].classes()).toContain('active')
    expect(deepLink.wrapper.findAll('section[id^="form-"]')[2].attributes('style') ?? '').not.toContain(
      'display: none',
    )
  })

  it('cat detail: renders a basic cat without talents', async () => {
    const { wrapper } = await mountAt('/unit?id=0')
    const text = wrapper.text()
    expect(text).toContain('貓咪')
    expect(text).not.toContain('載入貓咪資料中')
    expect(text).toContain('其他資訊')
    expect(text).not.toContain('本能解放')
  })

  it('enemy detail: renders migrated enemy stats and appearances', async () => {
    const { wrapper } = await mountAt('/enemy?id=32')
    const text = wrapper.text()
    expect(text).toContain('鴕鳥愛美惠')
    expect(text).not.toContain('載入敵人資料中')
    expect(text).toContain('搜尋出現關卡')
    expect(text).toContain('其他範圍攻擊')
  })

  it('home: card art uses small optimized WebP thumbnails', async () => {
    const { wrapper } = await mountAt('/')
    const srcs = wrapper.findAll('.card-art img').map(i => i.attributes('src'))
    expect(srcs).toEqual([
      '/img-opt/v2/i/o/cats@160.webp',
      '/img-opt/v2/i/o/enemy@160.webp',
      '/img-opt/v2/i/o/gacha@160.webp',
      '/img-opt/v2/i/o/stageUL@160.webp',
    ])
  })

  it('home: feature grid links to the same-origin rolls prediction tool', async () => {
    const { wrapper } = await mountAt('/')
    const card = wrapper.findAll('a.feature-card').find(a => a.text().includes('抽卡排程預測'))
    expect(card).toBeTruthy()
    expect(card!.attributes('href')).toBe('/tracks')
    expect(card!.attributes('target')).toBe('_blank')
  })

  it('today: renders the daily calendar and exposes version / date navigation', async () => {
    const { wrapper } = await mountAt('/today')
    const text = wrapper.text()
    expect(text).toContain('TODAY\'S SCHEDULE')
    expect(text).toContain('限時時段')
    expect(text).toContain('全天開放')
    expect(wrapper.findAll('.day-card').length).toBeGreaterThan(0)
    expect(wrapper.text()).toContain('月份關卡')
    const versionButtons = wrapper.findAll('.version-switch button')
    expect(versionButtons.map(button => button.text())).toEqual(['繁中版', '日文版'])
    expect(versionButtons[0].classes()).toContain('active')
    await versionButtons[1].trigger('click')
    expect(versionButtons[1].classes()).toContain('active')
    const todayButton = wrapper.findAll('button').find(button => button.text().includes('回到今天'))!
    expect(todayButton.attributes('disabled')).toBeDefined()

    const prevButton = wrapper.find('button[aria-label="前一天"]')
    await prevButton.trigger('click')
    expect(todayButton.attributes('disabled')).toBeUndefined()
    await todayButton.trigger('click')
    expect(todayButton.attributes('disabled')).toBeDefined()
  })

  it('today: legacy /today.html alias resolves to the same view', async () => {
    const { wrapper, router } = await mountAt('/today.html')
    expect(wrapper.text()).toContain('今日活動日曆')
    expect(router.currentRoute.value.name).toBe('today')
  })

  it('images: local image tags all point at /img-opt/v2', async () => {
    for (const path of ['/cats?form=5', '/enemies', '/gachas/Ancient_Eggs', '/collabs/Gudetama', '/stage?s=0-0-0', '/compare?forms=0-0,1-2', '/today']) {
      const { wrapper } = await mountAt(path)
      const srcs = wrapper.findAll('img').map(i => i.attributes('src') ?? '')
      expect(srcs.filter(s => s.startsWith('/img/')), path).toEqual([])
      // /today only renders icons for timed events that are current at the real
      // clock time; late at night it can legitimately have no images at all.
      if (path !== '/today') expect(srcs.some(s => s.startsWith('/img-opt/v2/')), path).toBe(true)
    }
  })

  it('gacha countdown: list and detail show the active schedule', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-22T21:00:00+08:00'))
    try {
      const list = await mountAt('/gachas')
      expect(list.wrapper.find('.gacha-countdown-chip.is-active').exists()).toBe(true)
      expect(list.wrapper.text()).toContain('活動倒數 5 天 13 小時')

      const detail = await mountAt('/gachas/Xmas_Gals')
      const box = detail.wrapper.find('.gacha-countdown.is-active')
      expect(box.exists()).toBe(true)
      expect(box.text()).toContain('活動倒數')
      expect(box.text()).toContain('5 天 13 小時 59 分 59 秒')
      expect(box.text()).toContain('後結束')
      expect(box.text()).toContain('2026/12/14 11:00 – 2026/12/28 10:59')
    } finally {
      vi.useRealTimers()
    }
  })

  it('gacha detail: normal / rare / event / category pools all render', async () => {
    for (const [slug, needle] of [
      ['Cat_Capsules', '轉蛋'],
      ['Air_Busters', '稀有度'],
      ['13th_Anniversary', '使用道具'],
      ['Rare_Cats', '貓咪'],
    ] as const) {
      const { wrapper } = await mountAt('/gachas/' + slug)
      expect(wrapper.text(), slug).toContain(needle)
    }
  })

  it('gacha detail: banner uses optimized WebP with responsive srcset', async () => {
    const { wrapper } = await mountAt('/gachas/Ancient_Eggs')
    const banner = wrapper.find('.banner img')
    expect(banner.attributes('src')).toBe('/img-opt/v2/b/ancient_eggs.webp')
    expect(banner.attributes('srcset')).toContain('/img-opt/v2/b/ancient_eggs@640.webp 640w')
  })

  it('collab detail: renders sections for a known collab', async () => {
    const { wrapper } = await mountAt('/collabs/Gudetama')
    expect(wrapper.text()).toContain('關卡')
  })

  it('translator: shows terms for a query', async () => {
    const { wrapper } = await mountAt('/translator?q=' + encodeURIComponent('貓') + '&target=tcat')
    expect(wrapper.text()).toMatch(/共 \d+ 筆結果/)
  })

  it('stage: renders stage info and normalises the legacy alias URL', async () => {
    const { wrapper, router } = await mountAt('/stage.html?star=2')
    expect(wrapper.text()).toContain('消費統率力')
    expect(wrapper.text()).toContain('過關獎勵')
    expect(wrapper.find('.star-chip.active').text()).toBe('2★: 150%')
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(router.currentRoute.value.path).toBe('/stage')
    expect(router.currentRoute.value.query.s).toBe('0-0-0')
    expect(router.currentRoute.value.query.star).toBe('2')
  })

  it('stage: next button advances and syncs the URL', async () => {
    const { wrapper, router } = await mountAt('/stage?s=0-0-0')
    const before = wrapper.find('.stage-title').text()
    const next = wrapper.findAll('button').find(b => b.text().includes('下一關'))!
    await next.trigger('click')
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(router.currentRoute.value.query.s).not.toBe('0-0-0')
    expect(wrapper.find('.stage-title').text()).not.toBe(before)
  })

  it('stage: arrow keys switch to the next and previous stage', async () => {
    const { wrapper, router } = await mountAt('/stage?s=1-0-1')
    const before = wrapper.find('.stage-title').text()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(router.currentRoute.value.query.s).toBe('1-0-2')
    expect(wrapper.find('.stage-title').text()).not.toBe(before)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }))
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(router.currentRoute.value.query.s).toBe('1-0-1')
    expect(wrapper.find('.stage-title').text()).toBe(before)

    // Arrow keys while typing in the search box stay in the input.
    const input = wrapper.find('.stage-search input')
    await input.trigger('keydown', { key: 'ArrowRight' })
    expect(router.currentRoute.value.query.s).toBe('1-0-1')
  })

  it('stage: q parameter runs stage search and picking a result opens the stage', async () => {
    const { wrapper, router } = await mountAt('/stage?q=' + encodeURIComponent('天搖'))
    expect(wrapper.text()).toContain('搜尋結果：天搖')
    expect(wrapper.text()).toContain('天搖地動')
    expect(wrapper.find('.stage-search-results').exists()).toBe(true)
    await wrapper.find('.search-res-item').trigger('click')
    for (let i = 0; i < 4; i++) await flushPromises()
    expect(wrapper.find('.stage-hero').exists()).toBe(true)
    expect(router.currentRoute.value.query.s).toBe('0-0-0')
  })

  it('stage: filter panel runs an enemy-tower filter', async () => {
    const { wrapper } = await mountAt('/stage')
    await wrapper.find('button[aria-label="進階篩選"]').trigger('click')
    expect(wrapper.find('.stage-filter-panel').exists()).toBe(true)
    const btn = wrapper.findAll('.filter-icon-btn').find(b => b.attributes('title') === '速攻不可')!
    await btn.trigger('click')
    await flushPromises()
    expect(wrapper.find('.stage-filter-result').exists()).toBe(true)
    expect(wrapper.text()).toContain('關卡篩選結果')
  })

  it('stage: fixed lineup modal loads units, treasures and tech', async () => {
    const { wrapper } = await mountAt('/stage?s=18-0-1')
    const btn = wrapper.findAll('button').find(b => b.text().includes('查看固定編成'))!
    await btn.trigger('click')
    for (let i = 0; i < 12; i++) {
      await flushPromises()
      await new Promise(r => setTimeout(r, 10))
    }
    const bodyText = document.body.textContent ?? ''
    expect(bodyText).toContain('隊伍')
    expect(bodyText).toContain('寶物')
    expect(bodyText).toContain('科技')
  })

  it('stage: official and custom aliases render their own views', async () => {
    const official = await mountAt('/stage2.html')
    expect(official.wrapper.text()).toContain('依官方章節分類檢視')
    const custom = await mountAt('/stage3.html')
    expect(custom.wrapper.text()).toContain('依自訂分類檢視')
  })

  it('cat detail: opens the similar cats dialog with ranked matches', async () => {
    const { wrapper } = await mountAt('/unit?id=718&form=2')
    const btn = wrapper.findAll('button').find(b => b.text().includes('找相似貓咪'))
    expect(btn).toBeTruthy()
    await btn!.trigger('click')
    for (let i = 0; i < 12; i++) {
      await flushPromises()
      await new Promise(r => setTimeout(r, 10))
    }
    expect(document.body.textContent ?? '').toContain('與「三角錐貓」相似的貓咪')
    expect(document.body.querySelectorAll('.similar-row').length).toBeGreaterThan(0)
    expect(document.body.textContent ?? '').toContain('共同能力')
    wrapper.unmount()
  })

  it('compare page: opens the similar cats dialog from a column header', async () => {
    const { wrapper } = await mountAt('/compare?forms=718-1,452-2')
    const btn = wrapper.find('.cat-similar')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    for (let i = 0; i < 12; i++) {
      await flushPromises()
      await new Promise(r => setTimeout(r, 10))
    }
    expect(document.body.querySelectorAll('.similar-row').length).toBeGreaterThan(0)
    expect(document.body.textContent ?? '').toContain('加入比較')
    wrapper.unmount()
  })

  it('unknown .html path falls back to legacy link on the 404 view', async () => {
    const { wrapper } = await mountAt('/medal.html')
    expect(wrapper.text()).toContain('此頁面尚未遷移')
    const link = wrapper.find('a[href*="medal.html"]')
    expect(link.exists()).toBe(true)
  })
})