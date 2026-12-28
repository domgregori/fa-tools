import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures'

const lineholder = readFileSync('tests/data/hi1-lineholder.txt', 'utf8')
const reserve = readFileSync('tests/data/hi1-reserve.txt', 'utf8')
const training = readFileSync('tests/data/hi1-training.txt', 'utf8')
const hssDomestic = readFileSync('tests/data/hss-domestic.txt', 'utf8')
const hssCancelled = readFileSync('tests/data/hss-cancelled.txt', 'utf8')
const hssDeadhead = readFileSync('tests/data/hss-deadhead.txt', 'utf8')

test.describe('HI1 Reader', () => {
  test.beforeEach(async ({ page }) => {
    // HI1 Reader is a dev tool: it shows only in dev mode.
    await page.addInitScript(() => localStorage.setItem('fa-tools:dev-mode', 'true'))
  })

  test('a Lineholder HI1: trips, codes, pay items and the PROJ check', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox').fill('hi1')
    await page.getByRole('link', { name: /HI1 Reader/ }).click()
    await expect(page).toHaveURL(/#\/hi1$/)

    await page.getByLabel('Your HI1').fill(lineholder)
    await expect(page.getByRole('heading', { name: 'Month ending 31 Dec 2026' })).toBeVisible()
    await expect(page.getByText('As of 27 Dec, 14:06 · DFW · Lineholder')).toBeVisible()
    await expect(page.getByRole('status')).toContainText('add up to 54:20, the same as PROJ')

    const trip = page.getByRole('article', { name: 'Sequence 683' })
    await expect(trip).toContainText('Days 5–8')
    await expect(trip).toContainText('17:10')
    await expect(trip).toContainText('TAFB 59:28')
    await expect(trip).toContainText('GRU · 6 half days')
    await expect(trip).toContainText('Added · TT')
    await expect(trip).toContainText('Lineholder FAs trade line sequences')

    await expect(page.getByRole('article', { name: 'Sequence 41012' })).toContainText(
      'D609Deadhead',
    )
    await expect(page.getByRole('heading', { name: 'Holding time' })).toBeVisible()

    const removedList = page.getByRole('list', { name: 'Removed from your schedule' })
    await expect(removedList.getByRole('article')).toHaveCount(3)
    await expect(removedList).toContainText('Removed · OE')

    // The name and the phone numbers never show.
    await expect(page.getByText(/SAMPLE|555-555/)).toHaveCount(0)

    await page.getByRole('button', { name: 'Read another' }).click()
    await expect(page.getByLabel('Your HI1')).toHaveValue('')
  })

  test('a Reserve HI1 shows the guarantee, and no PROJ check', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(reserve)
    await expect(page.getByText('As of 16 Oct, 12:28 · Reserve')).toBeVisible()
    await expect(page.getByRole('status')).toHaveCount(0)
    await expect(page.getByText('Reserve calling out of time').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Pay protection (GUARPREM)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'RAP C' })).toBeVisible()
    await expect(page.getByRole('article', { name: 'Sequence 3709' })).toContainText(
      'C1427Cancelled',
    )
  })

  test('a training sequence shows its classes, and is not removed', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(training)
    await expect(page.getByRole('status')).toContainText('add up to 65:17, the same as PROJ')
    const t = page.getByRole('article', { name: 'Sequence 31006' })
    await expect(t).toContainText('Training 31006')
    await expect(t).toContainText('Training · TI')
    await expect(t).toContainText('Day 26 · CL83 · 14:30–19:45')
    await expect(t).toContainText('D3133Deadhead')
    await expect(page.getByRole('list', { name: 'Removed from your schedule' })).not.toContainText(
      '31006',
    )
  })

  test('the pay estimate uses the graduation date of Pay Rate', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('fa-tools:graduation-date', JSON.stringify('2020-06-01')),
    )
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(lineholder)
    const pay = page.getByRole('region', { name: 'Your pay Estimate' })
    await expect(pay).toContainText('54:20 × $62.67')
    await expect(pay).toContainText('$3,405.07')
    await expect(pay).toContainText('$4,012.64')
    await expect(pay).toContainText('9 flights × 35 min')
    await expect(page.getByText('It can be more on international flights')).toBeVisible()
    await expect(pay).toContainText('Wed, Dec 30')
  })

  test('the last HI1 opens again, without the personal lines; Clear removes it', async ({
    page,
  }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(lineholder)
    await expect(page.getByRole('heading', { name: /Month ending/ })).toBeVisible()
    const saved = await page.evaluate(() => localStorage.getItem('fa-tools:hi1-text') ?? '')
    expect(saved).toContain('MONTH ENDING')
    expect(saved).not.toMatch(/SAMPLE|555-555|100000/)
    await page.reload()
    await expect(page.getByRole('heading', { name: /Month ending/ })).toBeVisible()
    await page.getByRole('button', { name: 'Read another' }).click()
    await page.reload()
    await expect(page.getByLabel('Your HI1')).toHaveValue('')
  })

  test('Back from a CBA link keeps the HI1 and the place on the page', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(lineholder)
    const link = page.locator('.hi1 a[href*="#/cba"]').last()
    await link.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(200)
    await link.click()
    await expect(page).toHaveURL(/#\/cba/)
    await page.goBack()
    await expect(page.getByRole('heading', { name: /Month ending/ })).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 50)
  })

  test('with no graduation date the pay estimate asks for it', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(lineholder)
    await expect(page.getByText('Add your graduation date to see your pay')).toBeVisible()
    await expect(page.getByText('Total without the hourly pay')).toBeVisible()
  })

  test('an HSS: legs, duty periods and the RIG check, with no crew names', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(hssDomestic)
    await expect(page.getByRole('heading', { name: 'Sequence 2545' })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('TL is 5:00, the greatest')
    await expect(page.getByRole('status')).toContainText('minimum day')
    await expect(page.locator('p', { hasText: 'Sit RIG:' })).toContainText(
      '0:14 for 2:58 on the ground in CLT',
    )
    const dp = page.getByRole('region', { name: /Duty period 1/ })
    await expect(dp).toContainText('Sign in 10:40, day 11')
    await expect(dp).toContainText('+ 0:35 minimum day')
    await expect(page.getByText(/SAMPLE|EMP NBR|100000/)).toHaveCount(0)
  })

  test('an HSS shows the boarding pay of each flight', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('fa-tools:graduation-date', JSON.stringify('2020-06-01')),
    )
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(readFileSync('tests/data/hss-international.txt', 'utf8'))
    const card = page.getByRole('region', { name: 'Boarding pay' })
    await expect(card).toContainText('995 MIA → GRU')
    await expect(card).toContainText('IPD')
    await expect(card).toContainText('1:40 × half of')
    const pay = page.getByRole('region', { name: 'Your pay Estimate' })
    await expect(pay).toContainText('International pay (IPD)')
    await expect(pay).toContainText('16:11 × $3.75')
    await expect(pay).toContainText('Total for this sequence')
  })

  test('an HSS paid below the minimum day points to GUARPREM', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(hssCancelled)
    await expect(page.getByRole('status')).toContainText('1:56 less than the greatest')
    await expect(page.getByRole('status')).toContainText('GUARPREM')
    await expect(page.getByText('Cancelled').first()).toBeVisible()
  })

  test('an HSS deadhead shows its airline and flight', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill(hssDeadhead)
    await expect(page.getByText('AA 2910')).toBeVisible()
    await expect(page.getByRole('region', { name: /Duty period 2/ })).toContainText('2:22 deadhead')
  })

  test('text that is not an HI1 shows how to copy it', async ({ page }) => {
    await page.goto('./#/hi1')
    await page.getByLabel('Your HI1').fill('hello')
    await expect(page.getByRole('alert')).toContainText('This is not an HI1 or an HSS')
  })

  test('without dev mode the link does not open the tool', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('fa-tools:dev-mode'))
    await page.goto('./#/hi1')
    await expect(page.getByLabel('Your HI1')).toHaveCount(0)
  })
})
