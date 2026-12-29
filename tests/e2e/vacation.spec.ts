import { expect, test } from './fixtures'

test.describe('Vacation', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
    // Vacation is a dev tool: it shows only in dev mode.
    await page.addInitScript(() => localStorage.setItem('fa-tools:dev-mode', 'true'))
  })

  test('shows the days, the pay, filler days and the bid from the graduation date', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem('fa-tools:graduation-date', JSON.stringify('2020-06-01')),
    )
    await page.goto('./')
    await page.getByRole('searchbox').fill('filler days')
    await page
      .getByRole('link', { name: /Vacation/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/vacation$/)

    const banner = page.getByRole('region', { name: 'Vacation earned in 2026' })
    await expect(banner).toContainText('12days')
    await expect(banner).toContainText('6 years of service by Dec 31 · 12 days a year')
    await expect(banner).toContainText('Bid by Mar 7, 2027. Taken May 2027 – Apr 2028.')

    await expect(page.getByRole('region', { name: 'This vacation year' })).toContainText('10 days')
    // 12 days × 4:00 × $62.67 (7th year, rates from Oct 1, 2026).
    await expect(page.getByRole('region', { name: /Vacation pay/ })).toContainText('$3,008.16')
    await expect(page.getByRole('region', { name: 'Filler days' })).toContainText('up to 2 days')
    await expect(page.getByRole('region', { name: 'Vacation bid 2027' })).toContainText(
      'Mar 7 Primary vacation bid closes',
    )

    const mine = page.locator('.bar-row.mine')
    await expect(mine).toHaveCount(1)
    await expect(mine).toContainText('6')
    await expect(mine).toContainText('12 days')
  })

  test('with no graduation date it asks for it and shows the table', async ({ page }) => {
    await page.goto('./#/vacation')
    await expect(page.getByText('Add your graduation date to see your vacation')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Add in Settings' })).toHaveAttribute(
      'href',
      '#/settings/pay-rate',
    )
    await expect(
      page.getByRole('region', { name: /Vacation accrual/ }).getByRole('listitem'),
    ).toHaveCount(9)
    await expect(page.locator('.bar-row.mine')).toHaveCount(0)
  })
})
