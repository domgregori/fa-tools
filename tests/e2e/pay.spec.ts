import { expect, test, type Page } from './fixtures'

const card = (page: Page) => page.locator('section.now')
const question = (page: Page) => page.locator('#now-text')
const answer = (page: Page, name: string) =>
  card(page).getByRole('button', { name, exact: true }).click()
const trail = (page: Page) => page.getByRole('list', { name: 'Your answers' })

test.describe('Pay Protection', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./#/pay')
  })

  /** The illegal-through-no-fault questions start after this first answer. */
  const illegal = (page: Page) => answer(page, 'I cannot legally fly it')

  test('the rest numbers show as a table, with links to the contract', async ({ page }) => {
    await illegal(page)
    const table = card(page).getByRole('table')
    await expect(table.getByRole('columnheader')).toHaveText(['Contract rest', 'Hours', 'CBA'])
    const row = table.getByRole('row', { name: /Domestic Lineholder/ })
    await expect(row).toContainText('11:00')
    await expect(row.getByRole('link', { name: 'CBA 11.I' })).toHaveAttribute('href', '#/cba/11.I')
    await expect(table.getByRole('row', { name: /behind the door/ })).toContainText('8:00')
    await expect(card(page).locator('.detail strong')).toHaveText('FAA minimum rest: 10:00')
  })

  test('asks one question at a time and keeps a trail of answers', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Is your pay protected?' })).toBeVisible()
    await expect(question(page)).toHaveText('What happened to your trip?')
    await expect(card(page).locator('.detail')).toContainText('still paid')

    await illegal(page)
    await expect(question(page)).toHaveText('Which rule stops you from flying the trip?')
    await expect(card(page).locator('.detail')).toContainText('it is not your fault')
    await answer(page, 'The FAA legal minimum (10:00 rest)')
    await expect(question(page)).toHaveText('When can you no longer legally fly?')
    await expect(trail(page).getByRole('listitem')).toHaveCount(2)
    await expect(trail(page).locator('.chip')).toHaveText([
      'I cannot legally fly it',
      'The FAA legal minimum (10:00 rest)',
    ])
  })

  test('a late trip and a split on ends pay protected, with a link to the CBA', async ({
    page,
  }) => {
    await illegal(page)
    await answer(page, 'The FAA legal minimum (10:00 rest)')
    await answer(page, 'Before my next trip starts')
    await answer(page, 'No')
    await expect(question(page)).toHaveText(
      'Can you join the trip later, when you are legal again?',
    )
    await answer(page, 'Yes, I join it')

    await expect(question(page)).toHaveText('You join later: paid for what you miss')
    await expect(card(page)).toHaveClass(/paid/)
    await expect(card(page).locator('.verdict')).toHaveText('Pay protected')

    await card(page).getByRole('link', { name: 'CBA 10.K.1.a' }).click()
    await expect(page).toHaveURL(/#\/cba\/10\.K\.1\.a$/)
  })

  test('declining to split on is only partly protected', async ({ page }) => {
    await illegal(page)
    await answer(page, 'The FAA legal minimum (10:00 rest)')
    await answer(page, 'Before my next trip starts')
    await answer(page, 'No')
    await answer(page, 'I do not want to join it')
    await expect(card(page)).toHaveClass(/part/)
    await expect(card(page).locator('.verdict')).toHaveText('Partly paid')
  })

  test('contractual rest gives no pay protection; Start over goes back', async ({ page }) => {
    await illegal(page)
    await answer(page, 'Only the contract rest (more than the FAA 10:00)')
    await answer(page, 'Yes, I want my rest')
    await expect(card(page)).toHaveClass(/nopay/)
    await expect(card(page).locator('.verdict')).toHaveText('Not paid')
    await expect(card(page).locator('.detail')).toContainText('when your late trip ends')

    await page.getByRole('button', { name: 'Start over' }).click()
    await expect(question(page)).toHaveText('What happened to your trip?')
    await expect(trail(page)).toHaveCount(0)
  })

  test('a tap on an earlier answer goes back to that question', async ({ page }) => {
    await illegal(page)
    await answer(page, 'The FAA legal minimum (10:00 rest)')
    await answer(page, 'My trip has already started')
    await expect(trail(page).getByRole('listitem')).toHaveCount(3)

    await trail(page)
      .getByRole('button', { name: /When can you no longer legally fly/ })
      .click()
    await expect(question(page)).toHaveText('When can you no longer legally fly?')
    await expect(trail(page).getByRole('listitem')).toHaveCount(2)
  })

  test('a cancelled last trip of the month is paid in full', async ({ page }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Lineholder, or Reserve on a trip I picked up')
    await answer(page, 'Yes, it has the LS code')
    await answer(page, 'The whole trip')
    await expect(question(page)).toHaveText('Last trip cancelled: paid for all of it')
    await expect(card(page)).toHaveClass(/paid/)
    await expect(card(page).getByRole('link', { name: 'CBA 10.L.1' })).toBeVisible()
  })

  test('a reschedule after the first flight pays the greater of old or new', async ({ page }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Lineholder, or Reserve on a trip I picked up')
    await answer(page, 'No')
    await answer(page, 'After the first flight left')
    await answer(page, 'Reschedules me to other flying')
    await expect(question(page)).toHaveText('Rescheduled: paid the greater of old or new trip')
    await expect(card(page).locator('.verdict')).toHaveText('Pay protected')
    await expect(card(page).locator('.detail')).toContainText('substitute crew')
  })

  test('a full sequence cancellation (XI) is not pay protected', async ({ page }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Lineholder, or Reserve on a trip I picked up')
    await answer(page, 'No')
    await answer(page, 'Before I sign in')
    await answer(page, 'The whole trip cancelled - XI on my HI1')
    await answer(page, 'No')
    await expect(card(page)).toHaveClass(/nopay/)
    await expect(card(page).locator('.verdict')).toHaveText('Not paid')
    await expect(card(page).locator('.detail')).toContainText('call-out pay')
  })

  test('a Reserve back on the RAP after a full cancellation is not pay protected', async ({
    page,
  }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Reserve on an assigned trip')
    await answer(page, 'All the flights cancelled')
    await answer(page, 'No, I go back on my RAP')
    await expect(card(page)).toHaveClass(/nopay/)
    await expect(question(page)).toHaveText('Back on your RAP: not pay protected')
  })

  test('a Reserve with a delay into a Golden Day is paid for both trips', async ({ page }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Reserve on an assigned trip')
    await answer(page, 'A delay of more than 3 hours at origination')
    await answer(page, 'It now conflicts with my trip tomorrow')
    await answer(page, 'A Golden Day, and the trips overlap')
    await expect(card(page)).toHaveClass(/paid/)
  })

  test('refusing the rescheduled legs and flying none of it pays duty time only', async ({
    page,
  }) => {
    await answer(page, 'It was cancelled or changed')
    await answer(page, 'Lineholder, or Reserve on a trip I picked up')
    await answer(page, 'No')
    await answer(page, 'After the first flight left')
    await answer(page, 'I refuse the rescheduled legs')
    await answer(page, 'No, none of it')
    await expect(question(page)).toHaveText('Missed trip: duty time only')
    await expect(card(page)).toHaveClass(/nopay/)
  })

  test('a smaller plane before departure releases and pays the senior FAs', async ({ page }) => {
    await answer(page, 'The plane changed to a smaller one')
    await answer(page, 'Before the trip departed')
    await expect(card(page)).toHaveClass(/paid/)
    await expect(card(page).getByRole('link', { name: 'CBA 10.J.9.a' })).toBeVisible()
  })

  test('is found by searching "cancelled"', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('cancelled')
    await expect(page.getByRole('link', { name: /Pay Protection/ })).toBeVisible()
  })

  test('is found by searching "illegal"', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('illegal')
    await expect(page.getByRole('link', { name: /Pay Protection/ })).toBeVisible()
  })
})
