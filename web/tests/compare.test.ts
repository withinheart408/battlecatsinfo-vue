import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type DOMWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { defineComponent, h } from 'vue'
import { routes } from '@/router'
import { MAX_COMPARE, useCompareStore } from '@/stores/compare'

const Root = defineComponent({ render: () => h(RouterView) })

function iconNames(cell: DOMWrapper<Element>): Array<string | undefined> {
  return cell.findAll('.boost-icon').map(n => n.attributes('alt'))
}

function iconSrcs(cell: DOMWrapper<Element>): Array<string | undefined> {
  return cell.findAll('.boost-icon').map(n => n.attributes('src'))
}

async function mountAt(path: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createRouter({ history: createMemoryHistory(), routes })
  const url = new URL(path, 'http://localhost')
  const query: Record<string, string> = {}
  url.searchParams.forEach((v, k) => {
    if (!(k in query)) query[k] = v
  })
  await router.push({ path: url.pathname, query, hash: url.hash })
  await router.isReady()
  const wrapper = mount(Root, { global: { plugins: [pinia, router] } })
  for (let i = 0; i < 8; i++) {
    await flushPromises()
    await new Promise(r => setTimeout(r, 0))
  }
  return { wrapper, router }
}

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

describe('compare store', () => {
  it('toggles entries, enforces the max and persists to localStorage', () => {
    const store = useCompareStore()
    expect(MAX_COMPARE).toBe(4)
    expect(store.toggle({ id: 0, formIndex: 0 })).toBe('added')
    expect(store.has(0, 0)).toBe(true)
    expect(store.toggle({ id: 0, formIndex: 0 })).toBe('removed')
    for (let i = 1; i <= MAX_COMPARE; i++) {
      expect(store.toggle({ id: i, formIndex: 2 })).toBe('added')
    }
    expect(store.full).toBe(true)
    expect(store.toggle({ id: 99, formIndex: 0 })).toBe('full')
    expect(store.count).toBe(MAX_COMPARE)
    const raw = JSON.parse(localStorage.getItem('battlecatsinfo.compare.v1') ?? '[]')
    expect(raw).toHaveLength(MAX_COMPARE)
    store.remove(1, 2)
    expect(store.count).toBe(MAX_COMPARE - 1)
    store.clear()
    expect(store.count).toBe(0)
  })
})

describe('compare view', () => {
  it('renders legacy ?forms= columns and syncs the URL', async () => {
    const { wrapper, router } = await mountAt('/compare.html?forms=0-0,1-2')
    await flushPromises()
    expect(wrapper.find('.compare-table').exists()).toBe(true)
    const heads = wrapper.findAll('.cat-head')
    expect(heads).toHaveLength(2)
    expect(wrapper.findAll('.cat-name').map(n => n.text())).toEqual(['貓咪', '橡皮貓'])
    expect(wrapper.text()).toContain('HP')
    expect(wrapper.text()).toContain('DPS')
    expect(router.currentRoute.value.path).toBe('/compare')
    expect(router.currentRoute.value.query.forms).toBe('0-0,1-2')
  })

  it('supports the legacy ?targets= parameter with highest forms', async () => {
    const { wrapper, router } = await mountAt('/compare?targets=0,1')
    expect(wrapper.findAll('.cat-head')).toHaveLength(2)
    expect(router.currentRoute.value.query.forms).toBe('0-2,1-2')
    expect(wrapper.findAll('.cat-sub').map(n => n.text())).toEqual(['#0', '#1'])
    expect(wrapper.text()).not.toContain('第三型態')
  })

  it('recalculates stats when the level changes and removes entries', async () => {
    const { wrapper, router } = await mountAt('/compare?forms=0-0,1-0')
    const hpRow = wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === 'HP')!
    const before = hpRow.findAll('td')[0].text()
    const input = wrapper.find('.level-input')
    await input.setValue('10')
    await input.trigger('change')
    await flushPromises()
    const after = hpRow.findAll('td')[0].text()
    expect(after).not.toBe(before)

    const remove = wrapper.findAll('.cat-remove')[0]
    await remove.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.cat-head')).toHaveLength(1)
    expect(router.currentRoute.value.query.forms).toBe('1-0')
  })

  it('adds a cat by search from the compare page', async () => {
    const { wrapper } = await mountAt('/compare')
    expect(wrapper.find('.compare-empty').exists()).toBe(true)
    const input = wrapper.find('.add-search input')
    await input.setValue('坦克貓')
    await flushPromises()
    const results = wrapper.findAll('.add-result')
    expect(results.length).toBeGreaterThan(0)
    await results[0].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.cat-head')).toHaveLength(1)
    expect(wrapper.text()).toContain('橡皮貓')
  })

  it('visualises numeric gaps with relative bars, best labels and deltas', async () => {
    const { wrapper } = await mountAt('/compare?forms=0-0,1-0')
    const rowBy = (label: string) => wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === label)!

    const hpRow = rowBy('HP')
    const hpCells = hpRow.findAll('td')
    expect(hpCells).toHaveLength(2)
    const hpWidths = hpCells.map(c => (c.find('.stat-bar-fill').element as HTMLElement).style.width)
    expect(hpWidths).toContain('100%')
    expect(hpWidths.some(w => parseFloat(w) > 0 && parseFloat(w) < 100)).toBe(true)
    expect(hpRow.findAll('.stat-delta.best')).toHaveLength(1)
    expect(hpRow.findAll('.best-crown')).toHaveLength(1)
    expect(hpRow.find('.stat-delta.best').text()).toBe('最高')
    expect(hpCells[0].find('.stat-delta').text()).toContain('少')

    const cycleRow = rowBy('攻擊週期')
    expect(cycleRow.find('.stat-delta.best').text()).toBe('最短')
    expect(cycleRow.findAll('.stat-delta')[1].text()).toContain('慢')

    const priceRow = rowBy('價格')
    expect(priceRow.find('.stat-delta.best').text()).toBe('最低')
    expect(priceRow.findAll('.stat-delta')[1].text()).toBe('貴 75 元')

    const preRow = rowBy('出招前搖')
    expect(preRow.findAll('.stat-delta.same').map(n => n.text())).toEqual(['相同', '相同'])
    expect(preRow.findAll('.best-crown')).toHaveLength(0)
    expect(preRow.findAll('.stat-bar-fill.best')).toHaveLength(0)
  })

  it('merges ability boosts into basic stats with in-game ability icons', async () => {
    const { wrapper } = await mountAt('/compare?forms=0-0,1-0')
    expect(wrapper.find('.boost-icon').exists()).toBe(false)
    expect(wrapper.findAll('.base-sub')).toHaveLength(0)

    const boosted = await mountAt('/compare?forms=2-2,283-0')
    const rowBy = (label: string) =>
      boosted.wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === label)!

    const hp = rowBy('HP')
    const atk = rowBy('攻擊力')
    const dps = rowBy('DPS')
    expect(hp.findAll('td').map(iconNames)).toEqual([['善攻'], ['耐打']])
    expect(hp.findAll('td').map(iconSrcs)).toEqual([
      ['/img-opt/v2/i/a/25.webp'],
      ['/img-opt/v2/i/a/26.webp'],
    ])
    expect(atk.findAll('td').map(iconNames)).toEqual([['善攻'], ['大傷']])
    expect(dps.findAll('td').map(iconNames)).toEqual([['善攻'], ['大傷']])
    expect(hp.findAll('td')[0].find('.boost-icon').attributes('title')).toBe('善攻')
    expect(hp.findAll('.num-val').map(n => n.text())).toEqual(['32,000', '448,000'])
    expect(hp.findAll('.base-sub').map(n => n.text())).toEqual(['基本 12,800', '基本 89,600'])
    expect(atk.findAll('.base-sub').map(n => n.text())).toEqual(['基本 1,600', '基本 96,000'])

    const groups = boosted.wrapper.findAll('.group-row').map(n => n.text())
    expect(groups).toContain('基本數值')
    expect(groups).not.toContain('能力加成')
    expect(boosted.wrapper.text()).toContain('HP／攻擊力／DPS 已計入能力加成')
    expect(boosted.wrapper.text()).toContain('增攻')
  })

  it('shows non-trait buffs such as crit, wave and strengthen in basic stats', async () => {
    const { wrapper } = await mountAt('/compare?forms=16-2,94-0')
    const rowBy = (label: string) =>
      wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === label)!

    const hp = rowBy('HP')
    expect(hp.findAll('.boost-icon')).toHaveLength(0)
    expect(hp.findAll('.base-sub')).toHaveLength(0)
    expect(hp.findAll('.num-val').map(n => n.text())).toEqual(['33,750', '28,080'])
    const atk = rowBy('攻擊力')
    expect(atk.findAll('td').map(iconNames)).toEqual([['暴擊', '小波動'], ['波動']])
    expect(atk.findAll('.num-val').map(n => n.text())).toEqual(['25,920', '14,040'])
    expect(atk.findAll('.base-sub').map(n => n.text())).toEqual(['基本 10,800', '基本 7,020'])
    const dps = rowBy('DPS')
    expect(dps.findAll('td').map(iconNames)).toEqual([
      ['暴擊', '小波動'],
      ['波動'],
    ])
  })

  it('keeps an ability-icon slot on every cell of a boosted row so bars stay aligned', async () => {
    const { wrapper } = await mountAt('/compare?forms=452-2,718-1')
    const rowBy = (label: string) =>
      wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === label)!

    const atk = rowBy('攻擊力')
    expect(atk.findAll('td').every(td => td.classes('has-boost-row'))).toBe(true)
    expect(atk.findAll('td .boost-tags')).toHaveLength(2)
    expect(atk.findAll('td .boost-tags')[0].findAll('.boost-icon')).toHaveLength(0)
    expect(atk.findAll('td .boost-tags')[1].findAll('.boost-icon').map(n => n.attributes('alt'))).toEqual([
      '超生命體',
    ])
    expect(atk.findAll('td')[1].findAll('.breakdown-line').map(n => n.text())).toEqual(['超生命體11,664'])

    const hp = rowBy('HP')
    expect(hp.findAll('td .boost-tags')).toHaveLength(2)
    expect(hp.findAll('td .base-sub').map(n => n.text())).toEqual(['基本 17,550', '基本 29,700'])
    expect(hp.findAll('td')[0].findAll('.breakdown-line').map(n => n.text())).toEqual([
      '超耐打122,850',
    ])
    expect(hp.findAll('td')[1].findAll('.breakdown-line').map(n => n.text())).toEqual([
      '超生命體42,428',
      '耐打118,800',
      '超生命體・耐打169,714',
    ])

    const dps = rowBy('DPS')
    expect(dps.findAll('td')[1].findAll('.breakdown-line').map(n => n.text())).toEqual(['超生命體4,068'])

    const kb = rowBy('KB')
    expect(kb.findAll('td').some(td => td.classes('has-boost-row'))).toBe(false)
    expect(kb.findAll('.boost-tags')).toHaveLength(0)
  })

  it('shows targeted trait icons in each cat header', async () => {
    const { wrapper } = await mountAt('/compare?forms=452-2,718-1')
    const heads = wrapper.findAll('.cat-head')
    expect(heads).toHaveLength(2)
    expect(heads[0].find('.cat-traits').attributes('aria-label')).toBe('攻擊對象')
    expect(heads[0].find('.cat-traits').text()).toBe('')
    expect(heads[0].findAll('.cat-trait-icon').map(n => n.attributes('alt'))).toEqual([
      '鋼鐵敵人',
      '古代種',
    ])
    expect(heads[0].findAll('.cat-trait-icon').map(n => n.attributes('src'))).toEqual([
      '/img-opt/v2/i/e/3.webp',
      '/img-opt/v2/i/e/7.webp',
    ])
    expect(heads[1].findAll('.cat-trait-icon').map(n => n.attributes('alt'))).toEqual([
      '古代種',
      '惡魔',
    ])
  })

  it('cat search shows the compare tray and links to /compare', async () => {
    const { wrapper, router } = await mountAt('/cats?form=5')
    const btn = wrapper.find('.compare-btn')
    await btn.trigger('click')
    await flushPromises()
    expect(wrapper.find('.compare-tray').exists()).toBe(true)
    const go = wrapper.findAll('.compare-tray button').find(b => b.text().includes('開始比較'))!
    await go.trigger('click')
    for (let i = 0; i < 6; i++) await flushPromises()
    expect(router.currentRoute.value.path).toBe('/compare')
    expect(router.currentRoute.value.query.forms).toBeTruthy()
  })

  it('turns compare ability and trait icons into cat filter links', async () => {
    const { wrapper, router } = await mountAt('/compare?forms=452-2,718-1')
    const hpRow = wrapper.findAll('tbody tr').find(tr => tr.find('th').text() === 'HP')!

    const boostLinks = hpRow.findAll('.boost-tags .icon-filter-link.is-link')
    expect(boostLinks).toHaveLength(3)
    expect(boostLinks[0].attributes('aria-label')).toBe('篩選擁有「超耐打」能力的貓咪')
    await boostLinks[0].trigger('click')
    for (let i = 0; i < 8; i++) await flushPromises()
    expect(router.currentRoute.value.path).toBe('/cats')
    expect(router.currentRoute.value.query.abs).toBe('hasab(AB_RESISTS)')
    expect(wrapper.find('.results-status').text()).toContain('結果')

    const traitWrapper = await mountAt('/compare?forms=452-2,718-1')
    const traitLink = traitWrapper.wrapper.find('.cat-traits .icon-filter-link.is-link')
    expect(traitLink.attributes('aria-label')).toBe('篩選攻擊「鋼鐵敵人」的貓咪')
    expect(decodeURIComponent(traitLink.attributes('href') ?? '')).toContain('traits=trait&METAL')
    expect(traitWrapper.wrapper.findAll('.icon-tag.icon-filter-link.is-link').length).toBeGreaterThan(0)
  })
})