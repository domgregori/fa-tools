import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

async function openApp(page: Page) {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
}

const dutydayLink = (page: Page) => page.getByRole('link', { name: /Dutyday Calc/ })

test.beforeEach(async ({ page }) => {
  await openApp(page)
})

test.describe('tab bar', () => {
  test('each tab opens its page and marks itself as current', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Sections' })
    const appsTab = nav.getByRole('link', { name: 'Apps' })
    const settingsTab = nav.getByRole('link', { name: 'Settings' })
    const aboutTab = nav.getByRole('link', { name: 'About' })

    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(appsTab).toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')

    await settingsTab.click()
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
    await expect(settingsTab).toHaveAttribute('aria-current', 'page')
    await expect(appsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')

    await aboutTab.click()
    await expect(page.getByRole('heading', { name: 'About' })).toBeVisible()
    await expect(aboutTab).toHaveAttribute('aria-current', 'page')
    await expect(appsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')

    await appsTab.click()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(appsTab).toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')
  })
})

test.describe('search', () => {
  test('filters tools, shows an empty state and clears', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search tools and tags' })

    await search.fill('duty')
    await expect(dutydayLink(page)).toBeVisible()

    await search.fill('pay stub')
    await expect(dutydayLink(page)).toHaveCount(0)
    await expect(page.getByText(/^No tools match/)).toBeVisible()

    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toHaveValue('')
    await expect(dutydayLink(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Clear search' })).toHaveCount(0)
  })
})

test.describe('favorites', () => {
  test('starring a tool marks it as favorite across reloads', async ({ page }) => {
    await dutydayLink(page).click()
    await expect(page.getByRole('heading', { name: 'Dutyday Calc' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)

    const addStar = page.getByRole('button', { name: 'Add Dutyday Calc to favorites' })
    await expect(addStar).toHaveAttribute('aria-pressed', 'false')
    await addStar.click()
    await expect(
      page.getByRole('button', { name: 'Remove Dutyday Calc from favorites' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('link', { name: 'Apps' }).click()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(dutydayLink(page)).toContainText(', favorite')

    await page.reload()
    await expect(dutydayLink(page)).toContainText(', favorite')

    await dutydayLink(page).click()
    const removeStar = page.getByRole('button', { name: 'Remove Dutyday Calc from favorites' })
    await expect(removeStar).toHaveAttribute('aria-pressed', 'true')
    await removeStar.click()
    await expect(
      page.getByRole('button', { name: 'Add Dutyday Calc to favorites' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })
})

test.describe('appearance', () => {
  test('theme choice applies to the document and persists', async ({ page }) => {
    await page.goto('./#/settings')
    const group = page.getByRole('radiogroup', { name: 'Appearance' })
    const dark = group.getByRole('radio', { name: 'Dark' })
    const light = group.getByRole('radio', { name: 'Light' })
    const system = group.getByRole('radio', { name: 'Match phone' })

    await dark.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(dark).toHaveAttribute('aria-checked', 'true')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(
      page.getByRole('radiogroup', { name: 'Appearance' }).getByRole('radio', { name: 'Dark' }),
    ).toHaveAttribute('aria-checked', 'true')

    await light.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(light).toHaveAttribute('aria-checked', 'true')

    await system.click()
    await expect(system).toHaveAttribute('aria-checked', 'true')
    expect(await page.locator('html').evaluate((el) => el.getAttribute('data-theme'))).toBeNull()
  })
})

test.describe('last answer', () => {
  test('shows the hint when empty and the stored answer when present', async ({ page }) => {
    await expect(page.getByText('Your last answer shows here')).toBeVisible()

    await page.evaluate(() => {
      localStorage.setItem(
        'fa-tools:last-answer',
        JSON.stringify({
          appId: 'dutyday',
          label: 'Door closed by',
          value: '17:35',
          note: 'DFW time',
          state: 'legal',
          at: '2026-01-01T00:00:00Z',
        }),
      )
    })
    await page.reload()

    await expect(page.getByText('Your last answer shows here')).toHaveCount(0)
    await expect(page.getByText('17:35')).toBeVisible()
    await expect(page.getByText('Legal', { exact: true })).toBeVisible()
  })
})

test.describe('about', () => {
  test('links to Ko-fi and an issue email', async ({ page }) => {
    await page.goto('./#/about')

    const donate = page.getByRole('link', { name: 'Donate on Ko-fi' })
    await expect(donate).toHaveAttribute('href', 'https://ko-fi.com/dom_g')
    await expect(donate).toHaveAttribute('target', '_blank')

    const contact = page.getByRole('link', { name: 'Contact me here' })
    const href = await contact.getAttribute('href')
    expect(
      href?.startsWith('mailto:dom.gregori+fatools@gmail.com?subject=FA%20Tools%20Issue'),
    ).toBe(true)
  })
})

test.describe('routing', () => {
  test('an unknown hash route falls back to the Apps page', async ({ page }) => {
    await page.goto('./#/nope')

    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Search tools and tags' })).toBeVisible()
  })
})

test.describe('share', () => {
  test('opens a QR code and a send button for the app link', async ({ page }) => {
    await page.goto('./#/about')
    const toggle = page.getByRole('button', { name: 'Share App with another FA' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('img', { name: 'QR code for the FA Tools link' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send link' })).toBeVisible()
  })
})

test('About shows the version from the VERSION file', async ({ page }) => {
  const version = readFileSync('VERSION', 'utf8').trim()
  await page.goto('./#/about')
  const row = page.getByRole('listitem').filter({ hasText: 'Version' })
  await expect(row).toContainText(version)
})
