import { expect, test, type Page } from './fixtures'

const Q_TYPE = 'What kind of flying is in this duty period?'
const Q_TIME = 'What time do you sign in?'
const Q_DEPARTURE = 'When is the scheduled departure?'
const Q_BLOCK = 'What is the block time of the last leg?'
const Q_LAST_LEG = 'Is the last leg domestic or international?'

const answer = (page: Page) => page.getByRole('region', { name: 'Door closed by' })

async function chooseType(page: Page, name: RegExp) {
  await page.getByRole('radiogroup', { name: Q_TYPE }).getByRole('radio', { name }).click()
}

async function chooseLastLeg(page: Page, name: RegExp) {
  await page.getByRole('radiogroup', { name: Q_LAST_LEG }).getByRole('radio', { name }).click()
}

async function domesticToResult(page: Page, signIn: string, block: string) {
  await chooseType(page, /^Domestic or Canada/)
  await page.getByLabel(Q_TIME, { exact: true }).fill(signIn)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByLabel(Q_BLOCK, { exact: true }).fill(block)
  await page.getByRole('button', { name: 'Show answer', exact: true }).click()
}

async function expectAnswer(page: Page, time: string, nextDay: boolean) {
  const region = answer(page)
  await expect(region).toBeVisible()
  await expect(region.getByText(time, { exact: true })).toBeVisible()
  if (nextDay) {
    await expect(region.getByText('+1 day', { exact: true })).toBeVisible()
  } else {
    await expect(region.getByText('+1 day', { exact: true })).toHaveCount(0)
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.goto('./#/dutyday')
  await page.reload()
  await expect(page.getByRole('heading', { name: Q_TYPE })).toBeVisible()
})

test.describe('Dutyday Calc', () => {
  test('domestic result, calculation steps and last answer', async ({ page }) => {
    await domesticToResult(page, '0600', '310')
    await expectAnswer(page, '17:35', false)

    const showCalc = page.getByRole('button', { name: 'Show calculation' })
    await expect(showCalc).toHaveAttribute('aria-expanded', 'false')
    await showCalc.click()
    await expect(showCalc).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('21:00', { exact: true })).toBeVisible()
    await expect(page.getByText('20:45', { exact: true })).toBeVisible()
    await expect(page.getByText('CBA 11.F.1, sign-in 0500–1659 HBT', { exact: true })).toBeVisible()

    await page.goto('./')
    const card = page.getByRole('region', { name: 'Last answers' })
    await expect(card.getByText('17:35', { exact: true })).toBeVisible()
  })

  test('domestic band comes from the station sign-in time, with no home base switch', async ({
    page,
  }) => {
    await chooseType(page, /^Domestic or Canada/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('1730')
    await expect(page.getByRole('switch')).toHaveCount(0)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('200')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // 1700–2259 band: 13:00. 17:30 + 13:00 = 06:30 (+1) − 0:15 release − 2:00 block = 04:15 (+1).
    await expectAnswer(page, '04:15', true)
  })

  test('ODAN with an international last leg', async ({ page }) => {
    await chooseType(page, /^ODAN/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('2200')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('215')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await chooseLastLeg(page, /^International \(IPD or NIPD\)/)
    await expectAnswer(page, '10:15', true)
  })

  test('MR fuel landing extends the answer', async ({ page }) => {
    await chooseType(page, /^International Mid-Range \(MR\)/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('0700')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('1000')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await chooseLastLeg(page, /^International \(IPD or NIPD\)/)
    await expectAnswer(page, '13:30', false)

    const fuel = page.getByRole('switch', { name: 'Operational fuel landing' })
    await expect(fuel).not.toBeChecked()
    await fuel.click()
    await expect(fuel).toBeChecked()
    await expectAnswer(page, '14:30', false)
  })

  test('XL uses scheduled departure and skips the block question', async ({ page }) => {
    await chooseType(page, /^International Extended Long Range \(XL\)/)
    const departure = page.getByLabel(Q_DEPARTURE, { exact: true })
    await departure.fill('2215')
    await expect(departure).toHaveValue('22:15')
    await expect(page.getByRole('switch')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '01:15', true)
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toHaveCount(0)
    await expect(page.getByLabel(Q_BLOCK, { exact: true })).toHaveCount(0)
  })

  test('rejects a bad block time and a block that is too long', async ({ page }) => {
    await chooseType(page, /^Domestic or Canada/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('0600')
    await page.getByRole('button', { name: 'Next', exact: true }).click()

    await page.getByLabel(Q_BLOCK, { exact: true }).fill('9999')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('Type a block time like 310 or 1230.')
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toBeVisible()

    await page.getByLabel(Q_BLOCK, { exact: true }).fill('1500')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expect(page.getByText('Check the block time', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Change block time', exact: true }).click()
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toBeVisible()
    await expect(page.getByLabel(Q_BLOCK, { exact: true })).toBeVisible()
  })

  test('going back from the result to block time updates the answer', async ({ page }) => {
    await domesticToResult(page, '0600', '310')
    await expectAnswer(page, '17:35', false)

    await page.getByRole('button', { name: /^Last leg block/ }).click()
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toBeVisible()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('200')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '18:45', false)
    await expect(page.getByText('17:35', { exact: true })).toHaveCount(0)
  })

  test('reopening the app shows the last result', async ({ page }) => {
    await domesticToResult(page, '0600', '310')
    await expectAnswer(page, '17:35', false)

    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await page.goto('./#/dutyday')
    await expectAnswer(page, '17:35', false)
    await expect(page.getByRole('heading', { name: Q_TYPE })).toHaveCount(0)
  })

  test('the time field formats digits', async ({ page }) => {
    await chooseType(page, /^Domestic or Canada/)
    const field = page.getByLabel(Q_TIME, { exact: true })
    await field.fill('0600')
    await expect(field).toHaveValue('06:00')
  })

  test('lists 6 trip types, and a removed type saved before opens the type question', async ({
    page,
  }) => {
    await page.goto('./#/dutyday')
    await page.evaluate(() =>
      localStorage.setItem(
        'fa-tools:dutyday-input',
        JSON.stringify({
          type: 'domestic-long',
          signIn: '1800',
          departure: '',
          block: '500',
          lastLeg: null,
        }),
      ),
    )
    await page.reload()
    const types = page.getByRole('radiogroup', { name: Q_TYPE }).getByRole('radio')
    await expect(types).toHaveCount(6)
    await expect(types.filter({ hasText: /2-leg/ })).toHaveCount(0)
  })

  test('shows when the answer was made, and reopening keeps that time and a hidden card hidden', async ({
    page,
  }) => {
    await domesticToResult(page, '0600', '310')
    await expect(answer(page).getByText(/Calculated today at \d\d:\d\d/)).toBeVisible()
    const at = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('fa-tools:answers') ?? '{}').dutyday?.at)
    const first = await at()
    expect(first).toBeTruthy()

    // Swipe the card away on Apps (stored as hidden), then open the tool again.
    await page.evaluate(() => {
      const all = JSON.parse(localStorage.getItem('fa-tools:answers') ?? '{}')
      all.dutyday.hidden = true
      localStorage.setItem('fa-tools:answers', JSON.stringify(all))
    })
    await page.goto('./#/dutyday')
    await page.reload()
    await expectAnswer(page, '17:35', false)
    expect(await at()).toBe(first)
    await page.goto('./')
    await expect(page.getByRole('region', { name: 'Last answers' })).toHaveCount(0)

    // A new answer gets a new time and shows on Apps again.
    await page.goto('./#/dutyday')
    await page.getByRole('button', { name: /^Last leg block/ }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('300')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '17:45', false)
    expect(await at()).not.toBe(first)
    await page.goto('./')
    await expect(
      page.getByRole('region', { name: 'Last answers' }).getByText('17:45'),
    ).toBeVisible()
  })
})
