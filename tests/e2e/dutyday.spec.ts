import { expect, test, type Page } from '@playwright/test'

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

  test('domestic away from home base adds a day', async ({ page }) => {
    await chooseType(page, /^Domestic or Canada/)
    await page.getByLabel(Q_TIME, { exact: true }).fill('1730')
    await page.getByRole('switch', { name: 'Signing in away from home base' }).click()
    await page
      .getByRole('button', { name: 'Station one hour more ahead of home base', exact: true })
      .click()
    await expect(page.getByText('Station is 1 h ahead of home base', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel(Q_BLOCK, { exact: true }).fill('200')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expectAnswer(page, '06:15', true)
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
})
