import { expect, test } from '@playwright/test'

test('compare search uses pinyin dictionary from the Vite bundle', async ({ page }) => {
  await page.goto('/compare')
  const input = page.locator('.cat-search-input input')
  await input.fill('qs')
  const results = page.locator('.add-results-wrap .add-result')
  await expect(results.filter({ hasText: '京坂七穗・真' })).toBeVisible()
  await expect(page.locator('.add-results-wrap .add-count')).toContainText('全部列出')
})

test('stage page switches stages with arrow keys', async ({ page }) => {
  await page.goto('/stage?s=1-0-1')
  const title = page.locator('.stage-title')
  await expect(title).toBeVisible()
  const before = (await title.textContent()) ?? ''

  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/s=1-0-2/)
  await expect(title).not.toHaveText(before)

  await page.keyboard.press('ArrowLeft')
  await expect(page).toHaveURL(/s=1-0-1/)
  await expect(title).toHaveText(before)

  await page.locator('.stage-search input').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page).toHaveURL(/s=1-0-1/)
})

test('compare page merges ability boosts into basic stats with in-game ability icons', async ({ page }) => {
  await page.goto('/compare?forms=2-2,283-0')
  const hp = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: /^HP$/ }) })
  await expect(hp).toContainText('32,000')
  const hpIcons = hp.locator('.boost-icon')
  await expect(hpIcons).toHaveCount(2)
  await expect(hpIcons.nth(0)).toHaveAttribute('alt', '善攻')
  await expect(hpIcons.nth(0)).toHaveAttribute('title', '善攻')
  await expect(hpIcons.nth(0)).toHaveAttribute('src', /\/img-opt\/v2\/i\/a\/25\.webp$/)
  await expect(hpIcons.nth(1)).toHaveAttribute('alt', '耐打')
  await expect(hpIcons.nth(1)).toHaveAttribute('src', /\/img-opt\/v2\/i\/a\/26\.webp$/)
  await expect(hp.locator('.base-sub')).toHaveText(['基本 12,800', '基本 89,600'])
  const atk = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: '攻擊力' }) })
  const atkIcons = atk.locator('.boost-icon')
  await expect(atkIcons).toHaveCount(2)
  await expect(atkIcons.nth(0)).toHaveAttribute('alt', '善攻')
  await expect(atkIcons.nth(1)).toHaveAttribute('alt', '大傷')
  await expect(atkIcons.nth(1)).toHaveAttribute('src', /\/img-opt\/v2\/i\/a\/28\.webp$/)
  await expect(page.locator('.group-row').first()).toContainText('基本數值')
  await expect(page.locator('.group-row').filter({ hasText: '能力加成' })).toHaveCount(0)
  await expect(page.locator('.ability-note')).toContainText('已計入能力加成')
  await expect(page.locator('.ability-note')).toContainText('增攻')
  await expect(page.locator('.ability-note')).toContainText('圖示為生效能力')
  await expect(page.locator('.stat-delta.best .best-crown').first()).toBeVisible()
  await expect(page.locator('.stat-delta.best .best-mark').first()).toContainText(/最高|最遠|最快|最短|最低|最多/)
  await page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: /^HP$/ }) }).locator('.boost-tags .icon-filter-link.is-link').first().click()
  await expect(page).toHaveURL(/\/cats\?abs=.*AB_GOOD/)
  await expect(page.locator('.results-status')).toContainText('結果')
})

test('compare page includes crit, wave and strengthen in basic stats', async ({ page }) => {
  await page.goto('/compare?forms=16-2,94-0')
  const atk = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: '攻擊力' }) })
  const atkIcons = atk.locator('.boost-icon')
  await expect(atkIcons).toHaveCount(3)
  await expect(atkIcons.nth(0)).toHaveAttribute('alt', '暴擊')
  await expect(atkIcons.nth(1)).toHaveAttribute('alt', '小波動')
  await expect(atkIcons.nth(2)).toHaveAttribute('alt', '波動')
  await expect(atk.locator('.num-val')).toHaveText(['25,920', '14,040'])
  await expect(atk.locator('.base-sub')).toHaveText(['基本 10,800', '基本 7,020'])
  const dps = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: /^DPS$/ }) })
  await expect(dps.locator('.num-val')).toHaveText(['3673', '3369'])
  await expect(dps.locator('.boost-icon')).toHaveCount(3)
})

test('compare page shows per-ability and combination breakdown like the legacy site', async ({ page }) => {
  await page.goto('/compare?forms=452-2,718-1')
  const hp = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: /^HP$/ }) })
  await expect(hp.locator('.num-val')).toHaveText(['122,850', '169,714'])
  await expect(hp.locator('.base-sub')).toHaveText(['基本 17,550', '基本 29,700'])
  const lastCell = hp.locator('td').nth(1)
  await expect(lastCell.locator('.breakdown-label')).toHaveText(['超生命體', '耐打', '超生命體・耐打'])
  await expect(lastCell.locator('.breakdown-val')).toHaveText(['42,428', '118,800', '169,714'])
  await expect(hp.locator('td').nth(0).locator('.breakdown-label')).toHaveText(['超耐打'])
  const atk = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: '攻擊力' }) })
  await expect(atk.locator('td').nth(1).locator('.breakdown-line')).toHaveText(['超生命體11,664'])
  const dps = page.locator('tr').filter({ has: page.locator('th.row-label', { hasText: /^DPS$/ }) })
  await expect(dps.locator('td').nth(1).locator('.breakdown-line')).toHaveText(['超生命體4,068'])
})

test('compare page gives every compared cat an equal column width', async ({ page }) => {
  const headWidths = async () =>
    page.locator('thead .cat-head').evaluateAll(cells =>
      cells.map(cell => cell.getBoundingClientRect().width),
    )

  await page.goto('/compare?forms=2-2,283-0')
  await expect(page.locator('thead .cat-head')).toHaveCount(2)
  const desktop = await headWidths()
  expect(desktop).toHaveLength(2)
  expect(Math.max(...desktop) - Math.min(...desktop)).toBeLessThan(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/compare?forms=2-2,283-0,16-2')
  await expect(page.locator('thead .cat-head')).toHaveCount(3)
  const mobile = await headWidths()
  expect(mobile).toHaveLength(3)
  expect(Math.max(...mobile) - Math.min(...mobile)).toBeLessThan(1)
  const hpCellWidths = await page
    .locator('tbody tr')
    .filter({ has: page.locator('th.row-label', { hasText: /^HP$/ }) })
    .locator('td')
    .evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width))
  expect(Math.max(...hpCellWidths) - Math.min(...hpCellWidths)).toBeLessThan(1)
})

test('cat search matches simplified query and includes summoned spirits', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('hansCrossSearch', '1'))
  await page.goto('/cats')
  const input = page.locator('.cat-search-input input')
  await input.fill('晦月骑士')
  await expect(page.locator('table tbody')).toContainText('晦月騎士黑路諾斯')
  await expect(page.locator('table tbody')).toContainText('「孤月騎士路諾斯」的精靈')
})

test('migrated cat detail renders on /unit and legacy /unit.html alias', async ({ page }) => {
  await page.goto('/unit?id=0')
  const detail = page.locator('.cat-detail-page')
  await expect(detail).toContainText('貓咪')
  await expect(detail).toContainText('其他資訊')
  await expect(detail).not.toContainText('載入貓咪資料中')

  await page.goto('/unit.html?id=0')
  await expect(page.locator('.cat-detail-page')).toContainText('最大基本等級')
})

test('cat detail: form tabs switch stats in place and survive reload on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/unit?id=6')
  const picker = page.locator('.form-picker')
  await expect(picker).toBeVisible()
  await expect(page.locator('#form-0')).toBeVisible()
  await expect(page.locator('#form-2')).toBeHidden()

  await picker.getByRole('tab', { name: /三階/ }).click()
  await expect(page.locator('#form-2')).toBeVisible()
  await expect(page.locator('#form-0')).toBeHidden()
  await expect(page.locator('#form-2 h2')).toContainText('三階')
  const levelValues = await page.locator('#form-2 .level-input').evaluateAll(els =>
    els.map(el => Number((el as HTMLInputElement).value)),
  )
  expect(levelValues).toEqual([...levelValues].sort((a, b) => b - a))
  await expect(page).toHaveURL(/form=3/)

  await page.reload()
  await expect(page.locator('#form-2')).toBeVisible()
  await expect(page.locator('#form-2 h2')).toContainText('三階')
  await expect(picker.getByRole('tab', { name: /三階/ })).toHaveAttribute('aria-selected', 'true')
})

test('similar cats dialog ranks matches from detail and compare pages', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/unit?id=718&form=2')
  await page.getByRole('button', { name: '找相似貓咪' }).click()
  const modal = page.locator('.similar-modal')
  await expect(modal).toContainText('與「三角錐貓」相似的貓咪')
  const rows = modal.locator('.similar-row')
  await expect(rows).toHaveCount(12)
  await expect(rows.first()).toContainText('耐打')
  const scores = (await rows.locator('.similar-score strong').allTextContents()).map(text => parseInt(text, 10))
  expect(scores).toEqual([...scores].sort((a, b) => b - a))
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()

  await page.goto('/compare?forms=718-1,452-2')
  await page.locator('.cat-similar').first().click()
  await expect(modal).toContainText('與「三角錐貓」相似的貓咪')
  const firstRow = modal.locator('.similar-row').first()
  await firstRow.getByRole('button', { name: '加入比較' }).click()
  await expect(firstRow).toContainText('已比較')
  await firstRow.locator('.similar-name').click()
  await expect(page).toHaveURL(/\/unit\?id=\d+/)
})

test('migrated enemy detail renders on /enemy and legacy /enemy.html alias', async ({ page }) => {
  await page.goto('/enemy?id=32')
  const detail = page.locator('.enemy-detail-page')
  await expect(detail).toContainText('鴕鳥愛美惠')
  await expect(detail).not.toContainText('載入敵人資料中')

  await page.goto('/enemy.html?id=32')
  await expect(page.locator('.enemy-detail-page')).toContainText('鴕鳥愛美惠')
})

test('enemy detail: multiplier updates stats and appearances modal lists stages', async ({ page }) => {
  await page.goto('/enemy?id=32')
  const hp = page.locator('.stats-grid .stat-cell').filter({ hasText: 'HP' }).locator('strong')
  await expect(hp).toHaveText('340,000')
  const mult = page.getByLabel('關卡倍率')
  await mult.fill('200')
  await mult.blur()
  await expect(hp).toHaveText('680,000')

  await page.getByRole('button', { name: '搜尋出現關卡' }).click()
  await expect(page.locator('.appears-list')).toContainText('傳奇關卡')
  await expect(page.locator('.appears-list')).toContainText('壞蛋的密林')
})

test('search advanced expression panel starts collapsed on mobile and expands on demand', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/cats?q=qs')
  const catAdvanced = page.locator('.advanced-panel')
  await expect(catAdvanced).not.toHaveAttribute('open', '')
  await catAdvanced.locator('summary').click()
  await expect(catAdvanced).toHaveAttribute('open', '')

  await page.goto('/enemies')
  await expect(page.locator('.advanced-panel')).not.toHaveAttribute('open', '')
})

test('mobile overlay boots from the main bundle and serves home instant search', async ({ page }) => {
  await page.goto('/')
  const form = page.locator('.hero-search.bc-home-search')
  await expect(form).toBeVisible()
  await form.locator('input').fill('sdm')
  const panel = form.locator('.bc-home-results')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('神燈貓')
})

test('today calendar renders schedule sections and navigates dates / versions', async ({ page }) => {
  await page.goto('/today')
  await expect(page.locator('.today-hero')).toContainText('今日活動日曆')
  await expect(page.locator('.date-line h1')).toContainText('月')
  await expect(page.locator('.timeline-section')).toContainText('限時時段')
  await expect(page.locator('.all-day-section .day-card').first()).toBeVisible()

  const tw = page.getByRole('button', { name: '繁中版' })
  const jp = page.getByRole('button', { name: '日文版' })
  await expect(tw).toHaveAttribute('aria-pressed', 'true')
  await jp.click()
  await expect(jp).toHaveAttribute('aria-pressed', 'true')
  await expect(tw).toHaveAttribute('aria-pressed', 'false')

  const todayButton = page.getByRole('button', { name: '回到今天' })
  await expect(todayButton).toBeDisabled()
  await page.getByRole('button', { name: '前一天' }).click()
  await expect(todayButton).toBeEnabled()
  await todayButton.click()
  await expect(todayButton).toBeDisabled()
})

test('top tabs switch by horizontal touch swipe with a page slide transition', async ({ browser }) => {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  const client = await context.newCDPSession(page)

  async function touchSwipe(x1: number, y1: number, x2: number, y2: number) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: x1, y: y1 }],
    })
    for (let i = 1; i <= 8; i++) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x1 + ((x2 - x1) * i) / 8, y: y1 + ((y2 - y1) * i) / 8 }],
      })
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }

  try {
    await page.goto('http://127.0.0.1:5190/')
    const activeTab = page.locator('.topnav-link.active')
    await expect(activeTab).toHaveText('主頁')
    await page.evaluate(() => {
      const seen: string[] = []
      ;(window as unknown as { __pageTransitionClasses?: string[] }).__pageTransitionClasses = seen
      const observer = new MutationObserver(() => {
        document
          .querySelectorAll(
            '.page-next-enter-active, .page-next-leave-active, .page-prev-enter-active, .page-prev-leave-active',
          )
          .forEach(el => {
            el.classList.forEach(name => {
              if (name.startsWith('page-') && !seen.includes(name)) seen.push(name)
            })
          })
      })
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['class'],
      })
    })

    await touchSwipe(340, 420, 50, 420)
    await expect(activeTab).toHaveText('貓咪')
    await expect(page).toHaveURL(/\/cats$/)
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __pageTransitionClasses?: string[] }).__pageTransitionClasses ?? [],
        ),
      )
      .toContain('page-next-enter-active')

    await touchSwipe(50, 420, 340, 420)
    await expect(activeTab).toHaveText('主頁')
    await expect(page).toHaveURL(/\/$/)
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { __pageTransitionClasses?: string[] }).__pageTransitionClasses ?? [],
        ),
      )
      .toContain('page-prev-enter-active')
  } finally {
    await context.close()
  }
})

test('gacha list and detail show active countdown and schedule range', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T13:00:00Z') })
  await page.goto('/gachas')
  const chip = page.locator('.gacha-countdown-chip.is-active').first()
  await expect(chip).toContainText('活動倒數')
  await expect(chip).toContainText('5 天 13 小時')

  await page.goto('/gachas/Xmas_Gals')
  const countdown = page.locator('.gacha-countdown.is-active')
  await expect(countdown).toContainText('活動倒數')
  await expect(countdown).toContainText('後結束')
  await expect(countdown).toContainText('2026/12/14 11:00 – 2026/12/28 10:59')
})

test('gacha and collab artwork is mirrored locally and never requests external image hosts', async ({ page }) => {
  const externalRequests: string[] = []
  page.on('request', req => {
    const url = req.url()
    if (/^https?:\/\//.test(url) && !url.startsWith('http://127.0.0.1:5190/')) externalRequests.push(url)
  })

  for (const [path, cardSelector] of [
    ['/gachas', '.gacha-card'],
    ['/collabs', '.collab-card'],
  ] as const) {
    await page.goto(path)
    const cards = page.locator(cardSelector)
    await expect(cards.first()).toBeVisible()
    const srcs = await cards.locator('img').evaluateAll(imgs => imgs.map(img => img.getAttribute('src') ?? ''))
    expect(srcs.length).toBeGreaterThan(20)
    expect(srcs.every(src => src.startsWith('/ext-img/v1/') || src.startsWith('/img-opt/v2/'))).toBe(true)
    expect(srcs.filter(src => src.startsWith('/ext-img/v1/')).length).toBeGreaterThan(20)

    await page.evaluate(async () => {
      const step = Math.max(400, Math.floor(window.innerHeight * 0.7))
      for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y)
        await new Promise(resolve => setTimeout(resolve, 80))
      }
      window.scrollTo(0, document.documentElement.scrollHeight)
    })
    await expect
      .poll(() =>
        page.evaluate(() => {
          const imgs = [...document.images].filter(img => img.getAttribute('src')?.startsWith('/ext-img/v1/'))
          return { total: imgs.length, broken: imgs.filter(img => !img.complete || img.naturalWidth === 0).length }
        }),
      )
      .toMatchObject({ broken: 0 })
    await expect
      .poll(() =>
        page.evaluate(
          () => [...document.images].filter(img => img.getAttribute('src')?.startsWith('/ext-img/v1/')).length,
        ),
      )
      .toBeGreaterThan(20)
  }

  for (const [path, bannerSelector] of [
    ['/gachas/Xmas_Gals', '.banner img'],
    ['/collabs/Demon_Slayer__Kimetsu_No_Yaiba', '.collab-banner'],
  ] as const) {
    await page.goto(path)
    const banner = page.locator(bannerSelector)
    await expect(banner).toBeVisible()
    await expect(banner).toHaveAttribute('src', /^\/ext-img\/v1\/[0-9a-f]{16}\.webp$/)
    await expect.poll(() => banner.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  }

  expect(externalRequests).toEqual([])
})