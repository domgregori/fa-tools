import { apps } from '../../src/apps/registry'
import { expect, test } from './fixtures'

const devTools = apps.filter((a) => a.dev).length

test.describe('Dev mode', () => {
  test('hidden: 6 taps on the version show the dev tools, 6 more hide them', async ({ page }) => {
    // Off: Links is not on Apps, not in search, and its link opens no tool.
    await page.goto('./')
    await page.getByRole('searchbox').fill('links')
    await expect(page.getByRole('link', { name: /^Links/ })).toHaveCount(0)
    await page.goto('./#/links')
    await expect(page.getByRole('searchbox', { name: 'Search links' })).toHaveCount(0)

    await page.goto('./#/about')
    const version = page.getByText('Version', { exact: true })
    const tools = Number(
      await page.locator('li', { hasText: 'Tools' }).locator('.value').textContent(),
    )
    // Nothing in About says the version can be tapped.
    await expect(page.getByText(/dev mode/i)).toHaveCount(0)
    for (let i = 0; i < 6; i++) await version.click()
    await expect(page.getByRole('status').filter({ hasText: 'Dev mode on' })).toBeVisible()
    await expect(page.locator('li', { hasText: 'Tools' }).locator('.value')).toHaveText(
      String(tools + devTools),
    )

    // On, also after a reload: Links shows and opens.
    await page.goto('./')
    await page.reload()
    await page.getByRole('searchbox').fill('links')
    await page
      .getByRole('link', { name: /^Links/ })
      .first()
      .click()
    await expect(page.getByRole('searchbox', { name: 'Search links' })).toBeVisible()

    await page.goto('./#/about')
    for (let i = 0; i < 6; i++) await page.getByText('Version', { exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Dev mode off' })).toBeVisible()
    await page.goto('./')
    await page.getByRole('searchbox').fill('links')
    await expect(page.getByRole('link', { name: /^Links/ })).toHaveCount(0)
  })
})
