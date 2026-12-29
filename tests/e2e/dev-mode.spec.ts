import { apps } from '../../src/apps/registry'
import { expect, test } from './fixtures'

const devTools = apps.filter((a) => a.dev)
/** The first dev tool, when there is one now (a new tool can start as a dev tool). */
const devTool = devTools[0]

test.describe('Dev mode', () => {
  test('hidden: 6 taps on the version turn it on, 6 more turn it off', async ({ page }) => {
    await page.goto('./#/about')
    const version = page.getByText('Version', { exact: true })
    const count = page.locator('li', { hasText: 'Tools' }).locator('.value')
    const tools = Number(await count.textContent())
    // Nothing in About says the version can be tapped.
    await expect(page.getByText(/dev mode/i)).toHaveCount(0)
    for (let i = 0; i < 6; i++) await version.click()
    await expect(page.getByRole('status').filter({ hasText: 'Dev mode on' })).toBeVisible()
    await expect(count).toHaveText(String(tools + devTools.length))

    // Still on after a reload.
    await page.reload()
    await expect(count).toHaveText(String(tools + devTools.length))

    for (let i = 0; i < 6; i++) await page.getByText('Version', { exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Dev mode off' })).toBeVisible()
    await expect(count).toHaveText(String(tools))
  })

  test('a dev tool shows only in dev mode', async ({ page }) => {
    test.skip(!devTool, 'No tool is a dev tool now.')
    const link = page.getByRole('link', { name: new RegExp(`^${devTool.name}`) })

    await page.goto('./')
    await page.getByRole('searchbox').fill(devTool.name)
    await expect(link).toHaveCount(0)

    await page.goto('./#/about')
    for (let i = 0; i < 6; i++) await page.getByText('Version', { exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Dev mode on' })).toBeVisible()
    await page.goto('./')
    await page.getByRole('searchbox').fill(devTool.name)
    await link.first().click()
    await expect(page).toHaveURL(new RegExp(`#/${devTool.id}$`))
  })
})
