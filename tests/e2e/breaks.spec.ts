import { expect, test, type Page } from './fixtures'

async function fill(page: Page, start: string, arrival: string) {
  await page.locator('#b-start').fill(start)
  await page.locator('#b-arrival').fill(arrival)
}

const row = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })

test.describe('Breaks Calc', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./#/breaks')
  })

  test('shows the time zone note and the defaults', async ({ page }) => {
    await expect(page.getByText('Use Arrival Timezone')).toBeVisible()
    await expect(page.getByRole('radio', { name: '2 breaks' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(page.locator('#b-gap')).toHaveValue('5')
    await expect(page.locator('#b-service')).toHaveValue('1h 20m')
  })

  test('3 breaks over midnight, with the extra minute going to service', async ({ page }) => {
    await page.getByRole('radio', { name: '3 breaks' }).click()
    await fill(page, '2200', '0600')
    await page.getByRole('button', { name: 'Calculate' }).click()

    await expect(page.getByText('2h 08m', { exact: true })).toBeVisible()
    await expect(row(page, 'Break 1')).toContainText(/22:00\s*–\s*00:08/)
    await expect(row(page, 'Break 2')).toContainText(/00:13\s*–\s*02:21/)
    await expect(row(page, 'Break 3')).toContainText(/02:26\s*–\s*04:34/)
    await expect(row(page, 'Follow-on service')).toContainText('04:39')
    await expect(page.getByText(/extra 1 min goes to follow-on service/)).toBeVisible()
  })

  test('Recalculate turns on only after a value changes', async ({ page }) => {
    await fill(page, '0100', '0900')
    await page.getByRole('button', { name: 'Calculate' }).click()
    const recalc = page.getByRole('button', { name: 'Recalculate' })
    await expect(recalc).toBeDisabled()
    await expect(page.getByText('3h 15m', { exact: true })).toBeVisible()

    await page.locator('#b-arrival').fill('0901')
    await expect(recalc).toBeEnabled()
    await expect(page.getByText(/You changed a value/)).toBeVisible()
    await recalc.click()
    await expect(recalc).toBeDisabled()
    await expect(row(page, 'Follow-on service')).toContainText('07:40')
  })

  test('too little time shows a problem, missing times show an error', async ({ page }) => {
    await page.getByRole('button', { name: 'Calculate' }).click()
    await expect(page.getByRole('alert')).toHaveText('Enter every time to calculate.')

    await fill(page, '0100', '0230')
    await page.getByRole('button', { name: 'Calculate' }).click()
    await expect(page.getByText('No time for 2 breaks')).toBeVisible()
  })

  test('the result shows on Apps, and the tool reopens with the last values', async ({ page }) => {
    await fill(page, '0100', '0900')
    await page.getByRole('button', { name: 'Calculate' }).click()

    await page.goto('./')
    const cards = page.getByRole('region', { name: 'Last answers' })
    await expect(cards.getByText('Breaks Calc', { exact: true })).toBeVisible()
    await expect(cards.getByText('3h 15m', { exact: true })).toBeVisible()
    // One small card per break inside the Breaks Calc card.
    await expect(cards.getByText('Break 1', { exact: true })).toBeVisible()
    await expect(cards.getByText('Break 2', { exact: true })).toBeVisible()
    await expect(cards.getByText('04:20', { exact: true })).toBeVisible()
    await expect(cards.getByText('07:35', { exact: true })).toBeVisible()
    await expect(cards.getByText('Service 07:40 · Arrival time 09:00')).toBeVisible()

    await page.goto('./#/breaks')
    await expect(page.locator('#b-start')).toHaveValue('01:00')
    await expect(page.getByText('3h 15m', { exact: true })).toBeVisible()
  })

  test('follow-on service shows hours and minutes as you type, and backspace takes a digit', async ({
    page,
  }) => {
    await page.goto('./#/breaks')
    const field = page.locator('#b-service')
    await field.click()
    await field.press('ControlOrMeta+a')
    await field.press('Backspace')
    await page.keyboard.type('1')
    await expect(field).toHaveValue('1m')
    await page.keyboard.type('20')
    await expect(field).toHaveValue('1h 20m')
    await page.keyboard.press('Backspace')
    await expect(field).toHaveValue('12m')
    await page.keyboard.type('5')
    await expect(field).toHaveValue('1h 25m')
  })

  test('Round to 5 minutes puts every break time on 0 or 5, and is kept', async ({ page }) => {
    const toggle = page.getByRole('switch', { name: 'Round to 5 minutes' })
    await expect(toggle).not.toBeChecked()
    await page.getByRole('radio', { name: '3 breaks' }).click()
    await fill(page, '2200', '0600')
    await page.getByRole('button', { name: 'Calculate' }).click()
    await expect(row(page, 'Break 1')).toContainText(/22:00\s*–\s*00:08/)

    // The toggle is an input: the result waits for Recalculate.
    await toggle.check()
    await page.getByRole('button', { name: 'Recalculate' }).click()
    await expect(page.getByText('2h 05m', { exact: true })).toBeVisible()
    await expect(row(page, 'Break 1')).toContainText(/22:00\s*–\s*00:05/)
    await expect(row(page, 'Break 2')).toContainText(/00:10\s*–\s*02:15/)
    await expect(row(page, 'Break 3')).toContainText(/02:20\s*–\s*04:25/)
    await expect(row(page, 'Follow-on service')).toContainText('04:30')

    // A start that is not on 0 or 5 moves to the next 5-minute mark, and the note says so.
    await fill(page, '2213', '0600')
    await page.getByRole('button', { name: 'Recalculate' }).click()
    await expect(row(page, 'Break 1')).toContainText(/22:15\s*–/)
    await expect(page.locator('.result .note')).toContainText(
      'Rounded to 5 minutes: break 1 starts at 22:15, 2 min after 22:13.',
    )

    await page.reload()
    await expect(page.getByRole('switch', { name: 'Round to 5 minutes' })).toBeChecked()
  })

  test('a mid-flight service goes between breaks, off by default', async ({ page }) => {
    const toggle = page.getByRole('switch', { name: 'Mid-flight service' })
    await expect(toggle).not.toBeChecked()
    await expect(page.locator('#b-mid')).toHaveCount(0)

    await page.getByRole('radio', { name: '3 breaks' }).click()
    await toggle.check()
    await expect(page.locator('#b-mid')).toHaveValue('45m')
    // Default place for 3 breaks: after break 2.
    await expect(page.getByRole('radio', { name: 'After break 2' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await fill(page, '2200', '0700')
    await page.getByRole('button', { name: 'Calculate' }).click()

    const cards = page.locator('.cards > li .break-name')
    await expect(cards).toHaveText(['Break 1', 'Break 2', 'Mid-flight service', 'Break 3'])
    await expect(row(page, 'Break 2')).toContainText(/00:18\s*–\s*02:31/)
    await expect(row(page, 'Mid-flight service')).toContainText(/02:36\s*–\s*03:21/)
    await expect(row(page, 'Break 3')).toContainText(/03:21\s*–\s*05:34/)
    await expect(row(page, 'Follow-on service')).toContainText('05:39')

    // After break 1 instead.
    await page.getByRole('radio', { name: 'After break 1' }).click()
    await page.getByRole('button', { name: 'Recalculate' }).click()
    await expect(cards).toHaveText(['Break 1', 'Mid-flight service', 'Break 2', 'Break 3'])

    // 2 breaks: the only place is after break 1.
    await page.getByRole('radio', { name: '2 breaks' }).click()
    await page.getByRole('button', { name: 'Recalculate' }).click()
    await expect(cards).toHaveText(['Break 1', 'Mid-flight service', 'Break 2'])

    await page.reload()
    await expect(page.getByRole('switch', { name: 'Mid-flight service' })).toBeChecked()
  })
})
