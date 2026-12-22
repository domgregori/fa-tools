import { expect, test } from './fixtures'

test.describe('Home base in Settings', () => {
  test('RAP Calc chooses it, and Dutyday Calc fills it in as the station', async ({ page }) => {
    // With no home base, RAP Calc links to the setting.
    await page.goto('./#/rap')
    await page.getByRole('link', { name: 'Set your home base' }).click()
    await expect(page).toHaveURL(/#\/settings\/home-base$/)

    const field = page.getByRole('textbox', { name: 'Home base' })
    await field.fill('clt')
    await expect(field).toHaveValue('CLT')

    await page.goto('./#/rap')
    await expect(page.locator('#r-base')).toHaveValue('CLT')
    await expect(page.getByRole('link', { name: 'Set your home base' })).toHaveCount(0)
    await page.getByRole('radio', { name: /RAP A/ }).click()
    await expect(page.getByRole('region', { name: 'Your RAP' })).toContainText('00:01–12:00')

    await page.goto('./#/dutyday')
    await page.getByRole('radio', { name: /^Domestic/ }).click()
    await page.getByRole('radio', { name: /^No/ }).click()
    const station = page.getByRole('textbox', { name: /^Which station/ })
    await expect(station).toHaveValue('CLT')
    await expect(page.getByText('Your home base from Settings.')).toBeVisible()
    await station.fill('MIA')
    await expect(page.getByText('Your home base from Settings.')).toHaveCount(0)
  })
})
