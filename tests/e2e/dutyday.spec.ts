import { expect, test, type Page } from './fixtures'

const Q_TYPE = 'What kind of flying is in this duty period?'
const Q_STATION = 'Which station do you sign in at?'
const Q_XL_STATION = 'Which station does the flight depart from?'
const Q_TIME = 'What time do you sign in?'
const Q_DEPARTURE = 'When is the scheduled departure?'
const Q_BLOCK = 'What is the block time of the last leg?'
const Q_LAST_LEG = 'Is the last leg domestic or international?'
const Q_ODAN = 'Is it an on-duty all-nighter (ODAN)?'
const Q_IPD = 'What is the block time of the longest IPD leg?'
const Q_MIXED = 'Is it 1 domestic + 1 IPD leg, scheduled over 14:00 on duty?'
const Q_NIPD = 'Is it a one-day turn of 2 NIPD legs, scheduled over 14:00 on duty?'

const answer = (page: Page) => page.getByRole('region', { name: 'Door closed by' })

/** Step 1 (kind of flying), step 2 (the narrowing question), then the station (MIA). */
async function chooseType(page: Page, kind: RegExp, question: string, choice: RegExp) {
  await page.getByRole('radiogroup', { name: Q_TYPE }).getByRole('radio', { name: kind }).click()
  await page
    .getByRole('radiogroup', { name: question })
    .getByRole('radio', { name: choice })
    .click()
  await answerStation(page)
}

async function answerStation(page: Page, code = 'mia') {
  await page.getByRole('textbox', { name: /^Which station/ }).fill(code)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
}

const domestic = (page: Page) => chooseType(page, /^Domestic/, Q_ODAN, /^No/)

async function chooseLastLeg(page: Page, name: RegExp) {
  await page.getByRole('radiogroup', { name: Q_LAST_LEG }).getByRole('radio', { name }).click()
}

async function domesticToResult(page: Page, signIn: string, block: string) {
  await domestic(page)
  await page.getByLabel(Q_TIME, { exact: true }).fill(signIn)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByLabel(Q_BLOCK, { exact: true }).fill(block)
  await page.getByRole('button', { name: 'Show answer', exact: true }).click()
}

async function expectAnswer(page: Page, time: string) {
  const region = answer(page)
  await expect(region).toBeVisible()
  await expect(region.getByText(time, { exact: true })).toBeVisible()
  // The answer never shows a day count ("+1 day"): the FA knows which day it is.
  await expect(region.getByText(/\+\d/)).toHaveCount(0)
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
    await expectAnswer(page, '17:35')

    const showCalc = page.getByRole('button', { name: 'Show calculation' })
    await expect(showCalc).toHaveAttribute('aria-expanded', 'false')
    await showCalc.click()
    await expect(showCalc).toHaveAttribute('aria-expanded', 'true')
    // The APFA order: sign-in + on-duty limit − debrief = latest release − last leg = door.
    const steps = page.locator('#calc-steps li')
    await expect(steps).toHaveCount(6)
    await expect(steps.locator('.step-value')).toHaveText([
      '06:00',
      '15:00',
      '0:15',
      '20:45',
      '3:10',
      '17:35',
    ])
    await expect(steps.nth(2)).toContainText('Debrief')
    await expect(steps.nth(3)).toContainText('Latest release')
    await expect(page.getByText('Release after block-in')).toHaveCount(0)
    await expect(page.getByText('CBA 11.F.1, sign-in 0500–1659 HBT', { exact: true })).toBeVisible()

    await page.goto('./')
    const card = page.getByRole('region', { name: 'Last answers' })
    await expect(card.getByText('17:35', { exact: true })).toBeVisible()
  })

  test('domestic band comes from the station sign-in time, with no home base switch', async ({
    page,
  }) => {
    await domestic(page)
    await page.getByLabel(Q_TIME, { exact: true }).fill('1730')
    await expect(page.getByRole('switch')).toHaveCount(0)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('200')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // 1700–2259 band: 13:00. 17:30 + 13:00 − 0:15 debrief = 06:15 − 2:00 block = 04:15.
    await expectAnswer(page, '04:15')
  })

  test('ODAN is under Domestic, with a domestic release and no last-leg question', async ({
    page,
  }) => {
    await chooseType(page, /^Domestic/, Q_ODAN, /^Yes, ODAN/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('2200')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('215')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // 22:00 + 15:00 = 13:00 (+1) − 0:15 release − 2:15 block = 10:30 (+1).
    await expectAnswer(page, '10:30')
    await expect(answer(page).locator('.answer-note')).toHaveText('ODAN')
  })

  test('one IPD leg of 9:00 is NR, with no last-leg question', async ({ page }) => {
    await chooseType(page, /^IPD/, Q_IPD, /^Up to 12:00/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('0800')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('900')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // NR 16:00: 08:00 + 16:00 = 24:00 − 0:30 release − 9:00 block = 14:30.
    await expectAnswer(page, '14:30')
    await expect(answer(page).getByText(/IPD · NR$/)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Longest IPD leg\s+Up to 12:00/ })).toBeVisible()
  })

  test('IPD over 12:00 is LR, and NIPD without the 14:00 turn is NR', async ({ page }) => {
    await chooseType(page, /^IPD/, Q_IPD, /^Over 12:00, up to 14:15/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('0800')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('1300')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // LR 18:00: 08:00 + 18:00 = 02:00 (+1) − 0:30 − 13:00 = 12:30.
    await expectAnswer(page, '12:30')
    await expect(answer(page).getByText(/IPD · LR$/)).toBeVisible()

    // Change the kind: LR does not fit NIPD, so step 2 asks again.
    await page.getByRole('button', { name: /^Flying/ }).click()
    await chooseType(page, /^NIPD only/, Q_NIPD, /^No/)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('300')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    // NR 16:00: 08:00 + 16:00 = 24:00 − 0:30 − 3:00 = 20:30.
    await expectAnswer(page, '20:30')
    await expect(answer(page).getByText(/NIPD · NR$/)).toBeVisible()
  })

  test('MR fuel landing extends the answer', async ({ page }) => {
    await chooseType(page, /^Mixed/, Q_MIXED, /^Yes/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('0700')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('1000')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await chooseLastLeg(page, /^International \(IPD or NIPD\)/)
    await expectAnswer(page, '13:30')

    const fuel = page.getByRole('switch', { name: 'Operational fuel landing' })
    await expect(fuel).not.toBeChecked()
    await fuel.click()
    await expect(fuel).toBeChecked()
    await expectAnswer(page, '14:30')
  })

  test('XL uses scheduled departure and skips the block question', async ({ page }) => {
    await chooseType(page, /^IPD/, Q_IPD, /^Over 14:15/)
    const departure = page.getByLabel(Q_DEPARTURE, { exact: true })
    await departure.fill('2215')
    await expect(departure).toHaveValue('22:15')
    await expect(page.getByRole('switch')).toHaveCount(0)
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '01:15')
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toHaveCount(0)
    await expect(page.getByLabel(Q_BLOCK, { exact: true })).toHaveCount(0)
  })

  test('rejects a bad block time and a block that is too long', async ({ page }) => {
    await domestic(page)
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
    await expectAnswer(page, '17:35')

    await page.getByRole('button', { name: /^Last leg block/ }).click()
    await expect(page.getByRole('heading', { name: Q_BLOCK })).toBeVisible()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('200')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '18:45')
    await expect(page.getByText('17:35', { exact: true })).toHaveCount(0)
  })

  test('reopening the app shows the last result', async ({ page }) => {
    await domesticToResult(page, '0600', '310')
    await expectAnswer(page, '17:35')

    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await page.goto('./#/dutyday')
    await expectAnswer(page, '17:35')
    await expect(page.getByRole('heading', { name: Q_TYPE })).toHaveCount(0)
  })

  test('the time field formats digits', async ({ page }) => {
    await domestic(page)
    const field = page.getByLabel(Q_TIME, { exact: true })
    await field.fill('0600')
    await expect(field).toHaveValue('06:00')
  })

  test('lists 4 kinds of flying, and a removed type saved before opens the first question', async ({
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
    const kinds = page.getByRole('radiogroup', { name: Q_TYPE }).getByRole('radio')
    await expect(kinds).toHaveText([/^Domestic/, /^NIPD only/, /^IPD/, /^Mixed/])
    await expect(kinds.filter({ hasText: /2-leg/ })).toHaveCount(0)
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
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
    await expectAnswer(page, '17:35')
    expect(await at()).toBe(first)
    await page.goto('./')
    await expect(page.getByRole('region', { name: 'Last answers' })).toHaveCount(0)

    // A new answer gets a new time and shows on Apps again.
    await page.goto('./#/dutyday')
    await page.getByRole('button', { name: /^Last leg block/ }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('300')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '17:45')
    expect(await at()).not.toBe(first)
    await page.goto('./')
    await expect(
      page.getByRole('region', { name: 'Last answers' }).getByText('17:45'),
    ).toBeVisible()
  })

  test('Start over clears every answer', async ({ page }) => {
    await domesticToResult(page, '0600', '310')
    await expectAnswer(page, '17:35')
    await page.getByRole('button', { name: 'Start over' }).click()

    await expect(page.getByRole('heading', { name: Q_TYPE })).toBeVisible()
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
    await page
      .getByRole('radiogroup', { name: Q_TYPE })
      .getByRole('radio', { name: /^Domestic/ })
      .click()
    await expect(
      page.getByRole('radiogroup', { name: Q_ODAN }).getByRole('radio', { checked: true }),
    ).toHaveCount(0)
    await page.getByRole('radiogroup', { name: Q_ODAN }).getByRole('radio', { name: /^No/ }).click()
    await expect(page.getByLabel(Q_STATION, { exact: true })).toHaveValue('')
    await answerStation(page)
    await expect(page.getByLabel(Q_TIME, { exact: true })).toHaveValue('')
    await page.getByLabel(Q_TIME, { exact: true }).fill('0600')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByLabel(Q_BLOCK, { exact: true })).toHaveValue('')

    // Cleared on the phone too: opening the tool again does not bring the old values back.
    await page.reload()
    await expect(page.getByRole('heading', { name: Q_TYPE })).toBeVisible()
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(0)
  })

  test('the answer shows the station time, and the station is in Your answers', async ({
    page,
  }) => {
    await domesticToResult(page, '0600', '310')
    const region = answer(page)
    await expect(region.getByText('17:35', { exact: true })).toBeVisible()
    await expect(region.getByText('MIA time', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: /^Station MIA/ }).click()
    await expect(page.getByLabel(Q_STATION, { exact: true })).toHaveValue('MIA')
    await answerStation(page, 'dfw')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expect(answer(page).getByText('DFW time', { exact: true })).toBeVisible()

    await page.goto('./')
    const card = page.getByRole('region', { name: 'Last answers' })
    await expect(card.getByText(/DFW time/)).toBeVisible()
  })

  test('the station must be a 3-letter code', async ({ page }) => {
    await page
      .getByRole('radiogroup', { name: Q_TYPE })
      .getByRole('radio', { name: /^Domestic/ })
      .click()
    await page.getByRole('radiogroup', { name: Q_ODAN }).getByRole('radio', { name: /^No/ }).click()
    await page.getByLabel(Q_STATION, { exact: true }).fill('MI')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('Type a 3-letter airport code, like MIA.')
    await answerStation(page, 'mia')
    await expect(page.getByLabel(Q_TIME, { exact: true })).toBeVisible()
  })

  test('XL asks for the departure station', async ({ page }) => {
    await page
      .getByRole('radiogroup', { name: Q_TYPE })
      .getByRole('radio', { name: /^IPD/ })
      .click()
    await page
      .getByRole('radiogroup', { name: Q_IPD })
      .getByRole('radio', { name: /^Over 14:15/ })
      .click()
    await expect(page.getByLabel(Q_XL_STATION, { exact: true })).toBeVisible()
    await answerStation(page, 'lhr')
    await page.getByLabel(Q_DEPARTURE, { exact: true }).fill('2215')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expect(answer(page).getByText('LHR time', { exact: true })).toBeVisible()
  })
})
