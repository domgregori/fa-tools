import { expect, test } from './fixtures'

test.describe('RAP Calc', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T05:00:00'))
  })

  test('the RAP after rest, the latest report, and a trip check', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox').fill('reserve rest')
    await page
      .getByRole('link', { name: /RAP Calc/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/rap$/)

    const result = page.getByRole('region', { name: 'Your RAP' })
    await expect(result).toContainText('Enter your RAP start')
    await page.getByLabel('RAP start').fill('0700')
    await expect(result).toContainText('07:00–19:00')
    await expect(result).toContainText('Latest report 21:00')

    // The contract example (12.E.5): rest ends 08:00, so the RAP starts 08:01; the end stays.
    await page.getByRole('switch', { name: 'Released from a sequence' }).check()
    await page.getByLabel('Release time').fill('2000')
    await expect(result).toContainText('08:01–19:00')
    await expect(result).toContainText('Rest ends 08:00')
    await expect(result).toContainText('No calls before 04:30')
    await expect(result.getByRole('link', { name: 'CBA 12.E.5' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'see Rest/DoubleUp' })).toHaveAttribute(
      'href',
      '#/hbr',
    )

    // A trip during the rest, then in the RAP.
    const trip = page.getByRole('region', { name: 'Trip' })
    await page.getByLabel('Report time').fill('0745')
    await expect(trip).toContainText('Cannot be assigned')
    await expect(trip).toContainText('during your rest')
    await page.getByLabel('Report time').fill('2100')
    await expect(trip).toContainText('Can be assigned')

    // The contract example (12.G.2): RAP 03:00-15:00, joining at a known departure of 18:05.
    await page.getByRole('switch', { name: 'Released from a sequence' }).uncheck()
    await page.getByLabel('RAP start').fill('0300')
    await page.getByRole('radio', { name: /Joining a trip in progress/ }).click()
    await page.getByLabel('Known departure').fill('1805')
    await expect(trip).toContainText('Cannot be assigned')
    await expect(trip).toContainText('Report 17:05')
    await page.getByLabel('Known departure').fill('1800')
    await expect(trip).toContainText('Can be assigned')
    await page.getByRole('switch', { name: /IPD flight/ }).check()
    await expect(trip).toContainText('Report 16:45')
  })

  test('a Flex Day after the RAP; its card counts down', async ({ page }) => {
    await page.goto('./#/rap')
    await page.getByLabel('RAP start').fill('1300')
    await page.getByRole('switch', { name: 'Flex Day after this RAP' }).check()
    const result = page.getByRole('region', { name: 'Your RAP' })
    await expect(result).toContainText('13:00–23:59')
    await expect(result).toContainText('Latest report 23:59')
    await page.getByLabel('Report time').fill('0030')
    await expect(page.getByRole('region', { name: 'Trip' })).toContainText('Flex Day')

    await page.goto('./')
    const card = page.locator('.cards li', { hasText: 'RAP Calc' })
    await expect(card).toContainText('13:00–23:59')
    await expect(card.locator('.countdown')).toHaveText(/^RAP starts in\s*8h 00m$/)
  })

  test('choose the base and RAP letter: the table fills the start and the end', async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date('2026-12-21T05:00:00'))
    await page.goto('./#/rap')
    // The current month is chosen; the file also has the month before and after.
    const months = page.getByRole('radiogroup', { name: 'Month' })
    await expect(months.getByRole('radio')).toHaveText(['NOV', 'DEC', 'JAN'])
    await expect(months.getByRole('radio', { name: 'DEC' })).toHaveAttribute('aria-checked', 'true')
    await months.getByRole('radio', { name: 'JAN' }).click()
    await expect(months.getByRole('radio', { name: 'JAN' })).toHaveAttribute('aria-checked', 'true')
    // A tapped month is not kept: the tool opens on the current month again.
    await page.reload()
    await expect(months.getByRole('radio', { name: 'DEC' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByText(/usual RAP times/)).toHaveCount(0)
    await page.locator('#r-base').selectOption('DFW')
    const letters = page.getByRole('radiogroup', { name: 'Your RAP' })
    await expect(letters.getByRole('radio')).toHaveText([
      /A\s*0200–1400/,
      /B\s*0600–1800/,
      /C\s*1000–2200/,
      /D\s*1400–0200/,
    ])
    await letters.getByRole('radio', { name: /RAP D/ }).click()
    await expect(page.getByLabel('RAP start')).toHaveValue('14:00')
    const result = page.getByRole('region', { name: 'Your RAP' })
    await expect(result).toContainText('14:00–02:00')
    await expect(result).toContainText('Latest report 04:00 (the next day)')

    // CLT RAP A is 0001-1200: the end from the table, not 12 hours after the start.
    await page.locator('#r-base').selectOption('CLT')
    await letters.getByRole('radio', { name: /RAP A/ }).click()
    await expect(result).toContainText('00:01–12:00')
    await expect(letters.getByRole('radio', { name: /RAP A/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    // A typed start that is not in the table: 12 hours, and no letter is chosen.
    await page.getByLabel('RAP start').fill('0300')
    await expect(result).toContainText('03:00–15:00')
    await expect(letters.getByRole('radio', { checked: true })).toHaveCount(0)

    await page.reload()
    await expect(page.locator('#r-base')).toHaveValue('CLT')
  })

  test('rest ends after the RAP starts: 1 minute after rest, or the next full RAP', async ({
    page,
  }) => {
    await page.goto('./#/rap')
    await page.locator('#r-base').selectOption('DFW')
    await page.getByRole('radio', { name: /RAP A/ }).click()
    await page.getByRole('switch', { name: 'Released from a sequence' }).check()
    await page.getByLabel('Release time').fill('1800')
    const result = page.getByRole('region', { name: 'Your RAP' })
    // DFW RAP A 02:00-14:00; rest ends 06:00.
    await expect(result).toContainText('06:01–14:00')
    const full = page.getByRole('switch', { name: 'Ask for the next full RAP' })
    await expect(page.locator('#r-full-note')).toContainText('You choose: start 06:01')

    // RAP B starts at 06:00, not after the rest: the next full RAP is C.
    await full.check()
    await expect(page.locator('#r-full-note')).toContainText('At DFW, that is RAP C, 1000–2200.')
    await expect(result).toContainText('10:00–22:00')
    await expect(result).toContainText('the next full RAP after your rest, as you asked')
    await page.reload()
    await expect(full).toBeChecked()
    await expect(result).toContainText('10:00–22:00')

    // No later RAP in the table on this day: Crew Scheduling says.
    await page.getByRole('radio', { name: /RAP D/ }).click()
    await page.getByLabel('Release time').fill('0600')
    await full.check()
    await expect(page.locator('#r-full-note')).toContainText('ask Crew Scheduling')
    await expect(result).toContainText('Your next full RAP')

    // Rest that ends after the RAP ends: always the next full RAP, with no switch.
    await page.getByLabel('RAP start').fill('1200')
    await page.getByRole('switch', { name: 'Last day of Reserve' }).check()
    await page.getByLabel('Release time').fill('1159')
    await expect(full).toHaveCount(0)
    await expect(result).toContainText('Your next full RAP')
    await expect(result).toContainText('Rest ends 23:59')
  })

  test('short call: sign in by 2 hours after the call, 3 at a co-terminal base', async ({
    page,
  }) => {
    await page.goto('./#/rap')
    const called = page.getByLabel('Crew Scheduling called at')
    await called.fill('2230')
    const result = page.getByRole('region', { name: 'Sign in by' })
    // No base: a switch says if it is a co-terminal base.
    await expect(result).toContainText('00:30')
    await expect(result).toContainText('2 hours after the call at 22:30, the next day.')
    await page.getByRole('switch', { name: 'Co-terminal base' }).check()
    await expect(result).toContainText('01:30')

    // The base decides, and the switch goes away.
    await page.locator('#r-base').selectOption('DFW')
    await expect(page.getByRole('switch', { name: 'Co-terminal base' })).toHaveCount(0)
    await expect(
      page.getByText('DFW is not a co-terminal base: 2 hours from the call.'),
    ).toBeVisible()
    await called.fill('0915')
    await expect(result).toContainText('11:15')
    await page.locator('#r-base').selectOption('LGA')
    await expect(page.getByText('LGA is a co-terminal base: 3 hours from the call.')).toBeVisible()
    await expect(result).toContainText('12:15')
    await expect(result.getByRole('link', { name: 'CBA 12.H.1' })).toBeVisible()
  })
})
