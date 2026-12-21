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

test('mobile overlay boots from the main bundle and serves home instant search', async ({ page }) => {
  await page.goto('/')
  const form = page.locator('.hero-search.bc-home-search')
  await expect(form).toBeVisible()
  await form.locator('input').fill('sdm')
  const panel = form.locator('.bc-home-results')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('神燈貓')
})