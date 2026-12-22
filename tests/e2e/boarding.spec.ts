import { expect, test } from './fixtures'

test.describe('Boarding Calc', () => {
  test.beforeEach(async ({ page }) => {
    // A fixed day: the 10/1/2026 column is in force.
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00'))
  })

  test('boarding and report times; pay needs a graduation date', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox').fill('boarding pay')
    await page
      .getByRole('link', { name: /Boarding Calc/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/boarding$/)

    const result = page.getByRole('region', { name: 'Boarding' })
    await expect(result).toContainText('Enter the scheduled departure')
    await expect(result).toContainText('Add your graduation date to see your boarding pay.')

    // Domestic, 161 seats or more (A321, 737, 777, 787): 40 minutes.
    await page.getByLabel('Scheduled departure').fill('0815')
    await expect(result).toContainText('07:35')
    await expect(result).toContainText('Report 07:15')

    // Fewer than 161 seats (A319, A320, A321T): 35 minutes.
    await page.getByRole('radio', { name: /Fewer than 161 seats/ }).click()
    await expect(result).toContainText('07:40')

    // San Juan and Hawaii are NIPD: 45 minutes. The aircraft question goes away.
    await page.getByRole('radio', { name: /^NIPD.*Hawaii.*San Juan/ }).click()
    await expect(page.getByRole('radiogroup', { name: 'Aircraft' })).toHaveCount(0)
    await expect(result).toContainText('07:30')

    // IPD: 50 minutes, report 1:15 before.
    await page.getByRole('radio', { name: /^IPD/ }).click()
    await expect(result).toContainText('07:25')
    await expect(result).toContainText('Report 07:00')

    // An early departure: the times are the day before.
    await page.getByLabel('Scheduled departure').fill('0030')
    await expect(result).toContainText(
      '23:40 The day before · 50 minutes before the 00:30 departure',
    )
    await expect(result).toContainText('Report 23:15 (the day before)')

    await expect(page.getByRole('link', { name: 'apfa.org' })).toHaveAttribute(
      'href',
      'https://www.apfa.org/boarding-times/',
    )
    await page.getByRole('link', { name: 'Add in Settings' }).click()
    await expect(page).toHaveURL(/#\/settings\/pay-rate$/)
  })

  test('boarding pay at half your rate, kept after a reload, and on its card', async ({ page }) => {
    await page.goto('./')
    // 7th year on 12/21/2026: $62.67 an hour.
    await page.evaluate(() =>
      localStorage.setItem('fa-tools:graduation-date', JSON.stringify('2020-03-15')),
    )
    await page.goto('./#/boarding')
    await page.getByLabel('Scheduled departure').fill('1400')
    const result = page.getByRole('region', { name: 'Boarding' })
    // 40 minutes at $31.335 an hour.
    await expect(result.locator('.money')).toHaveText('$20.89')
    await expect(result).toContainText('40 minutes at half your $62.67 hourly rate')

    await page.reload()
    await expect(page.getByLabel('Scheduled departure')).toHaveValue('14:00')
    await expect(result.locator('.money')).toHaveText('$20.89')

    await page.goto('./')
    const card = page.locator('.cards li', { hasText: 'Boarding Calc' })
    await expect(card).toContainText('13:20')
    await expect(card).toContainText('Departs 14:00 · 40 min boarding · $20.89 boarding pay')
    // The card counts down to 13:20, then to the departure.
    await expect(card.locator('.countdown')).toHaveText(/^Boarding in\s*1h 20m$/)
    await page.clock.setFixedTime(new Date('2026-12-21T13:45:00'))
    await page.reload()
    await expect(card.locator('.countdown')).toHaveText(/^Departs in\s*15m$/)
    await page.clock.setFixedTime(new Date('2026-12-21T14:05:00'))
    await page.reload()
    await expect(card.locator('.countdown')).toHaveCount(0)
    await expect(card).toContainText('13:20')
  })
})
