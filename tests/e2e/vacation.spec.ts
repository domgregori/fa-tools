import { expect, test } from './fixtures'

test.describe('Vacation', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00'))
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

    const banner = page.getByRole('region', { name: 'Vacation for May 2027 – Apr 2028' })
    await expect(banner).toContainText('12days')
    await expect(banner).toContainText('6 years of service by Dec 31 · 12 days a year')
    await expect(banner).toContainText('Earned in 2026. Bid in early 2027.')

    await expect(page.getByRole('region', { name: 'This vacation year' })).toContainText('10 days')
    // 12 days × 4:00 × $62.67 (7th year, rates from Oct 1, 2026).
    await expect(page.getByRole('region', { name: /Vacation pay/ })).toContainText('$3,008.16')
    await expect(page.getByRole('region', { name: 'Filler days' })).toContainText('up to 2 days')
    await expect(page.getByRole('region', { name: 'Vacation bid 2027' })).toContainText(
      'by Mar 7 Primary round closes',
    )
    // No company dates for 2027 yet: the 2026 timeline shows as an example.
    const example = page.getByRole('region', { name: 'The 2026 timeline' })
    await expect(example.getByRole('listitem')).toHaveCount(9)
    await expect(example).toContainText('Wed, Feb 25 Primary round closes')
    await expect(example).toContainText('Thu, Mar 12 Final results posted')

    const mine = page.locator('.bar-row.mine')
    await expect(mine).toHaveCount(1)
    await expect(mine).toContainText('6')
    await expect(mine).toContainText('12 days')
  })

  test('the calculator gives the pay and credit of any number of days', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('fa-tools:graduation-date', JSON.stringify('2020-06-01')),
    )
    await page.goto('./#/vacation')
    const card = page.getByRole('region', { name: /Vacation pay/ })
    const days = card.getByRole('spinbutton', { name: 'Vacation days' })
    await expect(days).toHaveValue('12')
    await expect(card).toContainText('48:00')

    // 6 days: the same 4:00 a day pay, but 3:30 a day credit.
    await days.fill('6')
    await expect(card).toContainText('$1,504.08')
    await expect(card).toContainText('3:30 a day')
    await expect(card).toContainText('21:00')

    await card.getByRole('button', { name: 'One day more' }).click()
    await expect(days).toHaveValue('7')
    await expect(card).toContainText('$1,754.76')
    await expect(card).toContainText('28:00')
    await expect(card).toContainText('4:00 a day')

    await page.getByRole('button', { name: 'Back to the 12 days you earned in 2026' }).click()
    await expect(days).toHaveValue('12')

    await days.fill('0')
    await expect(page.getByText('Enter 1 to 60 days.')).toBeVisible()
    await expect(card.locator('.money')).toHaveText('–')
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
