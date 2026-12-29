import { expect, test } from './fixtures'

test.describe('Delete All Data', () => {
  test('asks first; Cancel keeps the data, Delete removes it and starts again', async ({
    page,
  }) => {
    await page.goto('./#/settings')
    await expect(
      page.getByText(
        'All data is saved on this phone, no data is collected or shared to the cloud.',
      ),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Home base' }).fill('DFW')
    await page.evaluate(() => localStorage.setItem('other-site', 'keep'))
    const count = () =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('fa-tools:')).length)
    expect(await count()).toBeGreaterThan(0)

    await page.getByRole('button', { name: 'Delete All Data' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete all data' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('fa-tools:home-base'))).toBe('"DFW"')

    await page.getByRole('button', { name: 'Delete All Data' }).click()
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page).toHaveURL(/#\/$/)
    // A new start on Apps, with no home base saved. (The test setup marks the Welcome as seen.)
    await expect(page.getByRole('searchbox')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('fa-tools:home-base'))).toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('other-site'))).toBe('keep')
  })
})
