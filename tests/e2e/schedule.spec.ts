import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

/** A made-up portal schedule (tests/data), in the format of the FA portal "bymonth" page. */
const month = readFileSync('tests/data/schedule-bymonth.json', 'utf8')

test.describe('Schedule (dev mode)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fa-tools:dev-mode', 'true'))
  })

  test('the portal links, then a paste shows the month, the trips and the layover contacts', async ({
    page,
  }) => {
    await page.goto('./#/schedule')
    const links = page.getByRole('link', { name: /^Open my schedule as JSON/ })
    await expect(links).toHaveCount(2)
    await expect(links.first()).toHaveAttribute(
      'href',
      /^https:\/\/faportal\.aa\.com\/schedule\/bymonth\?month=\d{1,2}&year=\d{4}&loadMonthlyEvents=false$/,
    )
    await expect(links.first()).toHaveAttribute('target', '_blank')

    await page.getByLabel('Schedule JSON').fill(month)
    await expect(page.getByRole('heading', { name: 'DECEMBER 2026' })).toBeVisible()
    await expect(page.getByText('36:40')).toBeVisible()

    // The month: 5 weeks, and each trip is on its days.
    const grid = page.getByRole('grid')
    await expect(grid.getByRole('row')).toHaveCount(6)
    await expect(grid.getByRole('gridcell', { name: /^4 Dec: 4101/ })).toBeVisible()
    await expect(grid.getByRole('gridcell', { name: /^7 Dec: 4101/ })).toBeVisible()
    await expect(grid.getByRole('gridcell', { name: /^5 Dec: 4101/ })).toBeVisible()

    const trip = page.getByRole('article', { name: 'Sequence 4101' })
    await expect(trip).toContainText('17:00')
    await expect(trip).toContainText('IPD')
    await expect(trip).toContainText('Layover GRU · 39:00')
    await expect(trip.getByRole('link', { name: /555 0100/ })).toHaveAttribute(
      'href',
      'tel:+15550100',
    )

    const other = page.getByRole('article', { name: 'Sequence 4303' })
    await expect(other).toContainText('Deadhead')
    await expect(other).toContainText('Cancelled')

    // Training: its calendar code (RQ) leads to its card.
    await expect(grid.getByRole('gridcell', { name: /^23 Dec: RQ/ })).toBeVisible()
    await expect(page.getByRole('article', { name: 'RQ' })).toContainText('Training')

    // A tap on a bar goes to the card.
    await grid.getByRole('button', { name: 'Show 4303' }).first().click()
    await expect(other).toBeFocused()
  })

  test('kept after a reload, without the hotels and phones', async ({ page }) => {
    await page.goto('./#/schedule')
    await page.getByLabel('Schedule JSON').fill(month)
    await expect(page.getByRole('article', { name: 'Sequence 4101' })).toBeVisible()

    const saved = await page.evaluate(() => localStorage.getItem('fa-tools:schedule') ?? '')
    expect(saved).toContain('4101')
    expect(saved).not.toContain('Example Layover Hotel')
    expect(saved).not.toContain('555 0100')
    expect(saved).not.toContain('100000')

    await page.reload()
    const trip = page.getByRole('article', { name: 'Sequence 4101' })
    await expect(trip).toBeVisible()
    await expect(trip.getByRole('link', { name: /555 0100/ })).toHaveCount(0)
    await expect(
      page.getByText('Hotels and transport show only right after you paste.'),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(trip).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('fa-tools:schedule'))).toBe('""')
  })

  test('a wrong paste gets a plain message', async ({ page }) => {
    await page.goto('./#/schedule')
    const box = page.getByLabel('Schedule JSON')
    await box.fill(month.slice(0, 2000))
    await expect(page.getByRole('alert')).toContainText('This is not all of the page')
    await box.fill('{"hello": 1}')
    await expect(page.getByRole('alert')).toContainText('This is not your schedule')
  })
})
