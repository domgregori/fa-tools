import { expect, test } from './fixtures'

test.describe('Pay Rate', () => {
  test.beforeEach(async ({ page }) => {
    // A fixed day: the 10/1/2026 column is in force.
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00'))
  })

  test('without a graduation date: a notice, a link to Settings, and a rate from the table', async ({
    page,
  }) => {
    await page.goto('./#/pay-rate')
    await expect(page.getByText('Add your graduation date to see your rate')).toBeVisible()
    await expect(page.getByText('Pay before taxes')).toBeVisible()
    await page.getByLabel('Credit hours', { exact: true }).fill('75:30')
    await expect(page.getByText('Choose your rate in the table below')).toBeVisible()

    await page.getByRole('button', { name: '3rd year, from Oct 1, 2026: $42.76' }).click()
    await expect(page.getByRole('region', { name: 'Hourly rate' })).toContainText('$42.76')
    // 75:30 × $42.76
    await expect(page.locator('.money')).toHaveText('$3,228.38')

    await page.getByRole('link', { name: 'Add in Settings' }).click()
    await expect(page).toHaveURL(/#\/settings\/pay-rate$/)
    await expect(page.getByRole('group', { name: 'Pay Rate' })).toHaveClass(/flash/)
  })

  test('with a graduation date: your rate, the next change, and pay for your hours', async ({
    page,
  }) => {
    await page.goto('./#/settings/pay-rate')
    await page.getByLabel('Graduation date').fill('2020-03-15')
    await expect(page.getByRole('status').filter({ hasText: '7th year of service' })).toBeVisible()

    // The contract reference under the field opens the contract there.
    await page.getByRole('link', { name: 'CBA 20.B.1' }).click()
    await expect(page).toHaveURL(/#\/cba\/20\.B\.1$/)

    await page.goto('./#/pay-rate')
    const rate = page.getByRole('region', { name: 'Hourly rate' })
    await expect(rate).toContainText('Your rate')
    await expect(rate).toContainText('$62.67')
    await expect(rate).toContainText('7th year · rates from Oct 1, 2026')
    await expect(rate).toContainText('From Mar 15, 2027: $64.67 (8th year)')
    const mine = page.getByRole('button', { name: '7th year, from Oct 1, 2026: $62.67' })
    await expect(mine).toHaveAttribute('aria-pressed', 'true')

    await page.getByLabel('Credit hours', { exact: true }).fill('75.5')
    await page.getByLabel('Credit hours', { exact: true }).press('Enter')
    await expect(page.locator('.money')).toHaveText('$4,731.59')
    await expect(page.getByText('75:30 × $62.67 an hour.')).toBeVisible()

    // A rate from another column, then back to my rate.
    await page.getByRole('button', { name: '7th year, from Oct 1, 2027: $64.55' }).click()
    await expect(rate).toContainText('Rate from the table')
    await expect(page.locator('.money')).toHaveText('$4,873.53')
    await page.getByRole('button', { name: 'Use my rate' }).click()
    await expect(page.locator('.money')).toHaveText('$4,731.59')

    // Clear empties the field and keeps the focus in it.
    await page.getByRole('button', { name: 'Clear the credit hours' }).click()
    await expect(page.getByLabel('Credit hours', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Credit hours', { exact: true })).toBeFocused()
    await expect(page.locator('.money')).toHaveText('—')

    // The guarantee buttons fill in the hours.
    await page.getByRole('button', { name: '75:00 Reserve' }).click()
    await expect(page.getByLabel('Credit hours', { exact: true })).toHaveValue('75:00')
    await expect(page.locator('.money')).toHaveText('$4,700.25')
    await page.getByLabel('Credit hours', { exact: true }).fill('75:30')
    await page.getByLabel('Credit hours', { exact: true }).press('Enter')

    // Pay Rate puts no card on Apps.
    await page.goto('./')
    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
    await expect(page.getByText('$4,731.59')).toHaveCount(0)
  })

  test('says how to enter hours that cannot be read', async ({ page }) => {
    await page.goto('./#/pay-rate')
    await page.getByLabel('Credit hours', { exact: true }).fill('75:75')
    await expect(page.getByText('Enter hours as 75:30 or 75.5.')).toBeVisible()
  })
})
