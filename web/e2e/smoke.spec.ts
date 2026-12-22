import { expect, test } from '@playwright/test'

test('compare search uses pinyin dictionary from the Vite bundle', async ({ page }) => {
  await page.goto('/compare')
  const input = page.locator('.cat-search-input input')
  await input.fill('qs')
  const results = page.locator('.add-results-wrap .add-result')
  await expect(results.filter({ hasText: '京坂七穗・真' })).toBeVisible()
  await expect(page.locator('.add-results-wrap .add-count')).toContainText('全部列出')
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

test('gacha tabs switch by horizontal swipe with a slide transition', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/gachas')
  await expect(page.locator('.gacha-card').first()).toBeVisible()
  const activeTab = page.locator('.gacha-tabs .n-tabs-tab--active')
  await expect(activeTab).toContainText('全部')

  await page.evaluate(() => {
    const el = document.querySelector('.tab-swipe-area')
    if (!el) throw new Error('missing swipe area')
    ;(window as unknown as { __tabTransitionSeen?: boolean }).__tabTransitionSeen = false
    const observer = new MutationObserver(() => {
      if (
        el.querySelector(
          '.tab-next-enter-active, .tab-next-leave-active, .tab-prev-enter-active, .tab-prev-leave-active',
        )
      ) {
        ;(window as unknown as { __tabTransitionSeen?: boolean }).__tabTransitionSeen = true
      }
    })
    observer.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    })
  })

  const area = page.locator('.tab-swipe-area')
  const box = await area.boundingBox()
  if (!box) throw new Error('missing swipe area box')
  const y = Math.min(box.y + 220, 640)

  await page.mouse.move(box.x + box.width - 30, y)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, y, { steps: 8 })
  await page.mouse.up()
  await expect(activeTab).toContainText('常駐轉蛋')
  await expect(page).toHaveURL(/\/gachas$/)
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tabTransitionSeen?: boolean }).__tabTransitionSeen))
    .toBe(true)

  await page.mouse.move(box.x + 30, y)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 40, y, { steps: 8 })
  await page.mouse.up()
  await expect(activeTab).toContainText('全部')
  await expect(page.locator('.gacha-card').first()).toBeVisible()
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