import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { parseNews } from '../../src/lib/news'

// Plain Playwright test (not ./fixtures): here the launch popups must show.
const news = parseNews(readFileSync(new URL('../../content/whats-new.md', import.meta.url), 'utf8'))

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
})

test.describe('Launch popups', () => {
  test('Donate in Welcome closes it and opens the Donate tool', async ({ page }) => {
    await page.reload()
    const welcome = page.getByRole('dialog', { name: 'Welcome' })
    await welcome.getByRole('link', { name: 'Donate', exact: true }).click()
    await expect(welcome).toBeHidden()
    await expect(page).toHaveURL(/#\/donate$/)
    await expect(page.getByRole('list', { name: 'Ways to donate' })).toBeVisible()
  })

  test('first launch shows Welcome once, with the note and Donate', async ({ page }) => {
    await page.reload()
    const welcome = page.getByRole('dialog', { name: 'Welcome' })
    await expect(welcome).toBeVisible()
    await expect(welcome.getByRole('heading', { name: 'Welcome to FA Tools' })).toBeVisible()
    await expect(welcome.getByText(/Hey, I'm Dom\./)).toBeVisible()
    await expect(welcome.getByRole('link', { name: 'Donate', exact: true })).toHaveAttribute(
      'href',
      '#/donate',
    )
    await expect(welcome).toContainText('not an official American Airlines or APFA tool')
    await welcome.getByRole('button', { name: 'Get Started' }).click()
    await expect(welcome).toBeHidden()

    // Not again, and no What's New on top of it.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'FA Tools', exact: true })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('Escape closes the popup and it stays closed', async ({ page }) => {
    await page.reload()
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'FA Tools', exact: true })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test("a returning user gets the new What's New entry once", async ({ page }) => {
    // Data from before, and an older entry seen: like a user after an update.
    await page.evaluate(() => {
      localStorage.setItem('fa-tools:favorites', '["dutyday"]')
      localStorage.setItem('fa-tools:welcome-seen', 'true')
      localStorage.setItem('fa-tools:news-seen', '"00000000"')
    })
    await page.reload()
    const dialog = page.getByRole('dialog', { name: "What's New" })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: news[0].titleText })).toBeVisible()
    await dialog.getByRole('button', { name: 'Continue' }).click()
    await expect(dialog).toBeHidden()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'FA Tools', exact: true })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test("a user from before the Welcome gets What's New, not Welcome", async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('fa-tools:favorites', '["dutyday"]'))
    await page.reload()
    await expect(page.getByRole('dialog', { name: "What's New" })).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toHaveCount(0)
  })
})
