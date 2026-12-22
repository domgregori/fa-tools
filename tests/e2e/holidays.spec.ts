import { expect, test } from './fixtures'

test.describe('Holidays', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T12:00:00'))
  })

  test('shows the periods in date order, with the double-pay days', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox').fill('double pay')
    await page
      .getByRole('link', { name: /Holidays/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/holidays$/)

    const cards = page.getByRole('list', { name: /In date order/ }).locator(':scope > li')
    await expect(cards.getByRole('heading', { level: 3 })).toHaveText([
      'Christmas and New Year 2026–27',
      'July 4th week 2027',
      'Thanksgiving 2027',
      'Christmas and New Year 2027–28',
      'July 4th week 2028',
      'Thanksgiving 2028',
      'Christmas and New Year 2028–29',
    ])

    // The winter period starts tomorrow (Dec 22), so it is not in progress yet.
    const winter = cards.nth(0)
    await expect(winter).toContainText('Dec 22 – Jan 3, 2027')
    await expect(winter).not.toContainText('Now')
    await expect(
      winter.getByRole('listitem', {
        name: 'Thursday, December 24, critical period, Christmas Eve, double pay',
      }),
    ).toBeVisible()
    await expect(
      winter.getByRole('listitem', { name: 'Tuesday, December 22, critical period' }),
    ).toBeVisible()
    await expect(
      winter.getByRole('list', { name: 'Holiday pay days' }).getByRole('listitem'),
    ).toHaveCount(5)

    // July: no holiday pay days.
    await expect(cards.nth(1)).toContainText('No holiday pay days')

    // Thanksgiving 2027: Nov 24–28, and the Monday after is a Holiday Day out of the period.
    const tg = cards.nth(2)
    await expect(tg).toContainText('Nov 24 – Nov 28, 2027')
    await expect(tg).toContainText('+1 incentive point')
    await expect(
      tg.getByRole('list', { name: 'Holiday pay days' }).getByRole('listitem'),
    ).toHaveCount(4)
    await expect(tg).toContainText('Monday following Thanksgiving Day · not in the critical period')

    // No graduation date: no rate line.
    await expect(page.getByText(/an hour for you/)).toHaveCount(0)

    // More info: the details list and the FAQs, closed until tapped.
    const more = page.getByRole('region', { name: 'More info' })
    await expect(more.getByRole('list').first().getByRole('listitem')).toHaveCount(15)
    const faq = more.getByText('When will I be paid the Holiday Pay?')
    const answer = more.getByText(/mid-month paycheck/)
    await expect(answer).toBeHidden()
    await faq.click()
    await expect(answer).toBeVisible()
    await expect(more.getByText('Taken from apfa.org.')).toBeVisible()
    await expect(more.getByRole('link', { name: 'apfa.org' })).toHaveAttribute(
      'href',
      'https://www.apfa.org/resources/pay/pay-types/#holiday',
    )
    await expect(more.getByRole('link', { name: 'CBA 10.P' })).toHaveAttribute('href', '#/cba/10.P')

    await page.getByRole('link', { name: 'CBA 3.K', exact: true }).click()
    await expect(page).toHaveURL(/#\/cba\/3\.K$/)
  })

  test('marks the period in progress and today, with your double rate', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-24T09:00:00'))
    await page.goto('./')
    await page.evaluate(() => localStorage.setItem('fa-tools:graduation-date', '"2020-03-15"'))
    await page.goto('./#/holidays')
    await page.reload()
    const winter = page
      .getByRole('list', { name: /In date order/ })
      .locator(':scope > li')
      .first()
    await expect(winter).toContainText('Now')
    await expect(
      winter.getByRole('listitem', {
        name: 'Thursday, December 24, critical period, Christmas Eve, double pay, today',
      }),
    ).toBeVisible()
    // Dec 24, 2026: 7th year, 2026 column: $62.67 × 2.
    await expect(winter).toContainText('Holiday pay: $125.34 an hour for you')
  })
})
