import { readFileSync } from 'node:fs'
import { parseTree } from '../../src/apps/csdial/tree'
import { expect, test, type Page } from './fixtures'

/** The number from the encoded file, so it is not plain text in the tests. */
const parsed = parseTree(readFileSync('content/cs-dial/phone-tree.toml', 'utf8'))
const DIAL = parsed.ok ? parsed.tree.dial : ''
const PHONE = parsed.ok ? parsed.tree.phone : ''

const choice = (page: Page, name: string) =>
  page.locator('button.choice', {
    has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }),
  })

/** Taps a choice and returns the steps popup. */
async function openSteps(page: Page, name: string) {
  await choice(page, name).click()
  const dialog = page.getByRole('dialog', { name: `How to quick dial ${name}` })
  await expect(dialog).toBeVisible()
  return dialog
}

async function setLogin(page: Page) {
  await page.goto('./#/settings/cs-dial')
  await page.getByLabel('Employee number').fill('123456')
  await page.getByLabel('First 4 of DECS').fill('ab1Z')
}

test.describe('CS Quick Dial', () => {
  test('without a login: a notice, a link to Settings, and the keys to press', async ({ page }) => {
    await page.goto('./#/cs-dial')
    await expect(page.getByText('Add your CS login to quick dial')).toBeVisible()
    const sick = choice(page, 'Calling in sick')
    await expect(sick).toContainText('Then press # → 3 → 2')
    await expect(sick).toHaveAttribute('aria-label', 'Calling in sick, keys # 3 2')

    // The steps say what to enter and press; Dial calls only the number.
    const steps = await openSteps(page, 'Calling in sick')
    await expect(steps).toContainText(`Your phone calls ${PHONE}`)
    await expect(steps).toContainText('then your employee number')
    await expect(steps).toContainText('press # → 3 → 2')
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute('href', `tel:${DIAL}`)
    await steps.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.getByRole('link', { name: 'Add in Settings' }).click()
    await expect(page).toHaveURL(/#\/settings\/cs-dial$/)
    await expect(page.getByRole('heading', { name: 'CS Quick Dial' })).toBeInViewport()
    // The group the link opened pulses.
    await expect(page.getByRole('group', { name: 'CS Quick Dial' })).toHaveClass(/flash/)
  })

  test('with a login: Dial sends the login and the keys', async ({ page }) => {
    await page.goto('./#/settings/cs-dial')
    const group = page.getByRole('group', { name: 'CS Quick Dial' })
    await group.getByLabel('Employee number').fill('12a3456')
    await expect(group.getByLabel('Employee number')).toHaveValue('123456')
    await expect(page.getByRole('status').filter({ hasText: 'first 4 characters' })).toBeVisible()
    await group.getByLabel('First 4 of DECS').fill('ab1Z9')
    await expect(group.getByLabel('First 4 of DECS')).toHaveValue('ab1Z')
    await expect(page.getByRole('status').filter({ hasText: 'Quick dial is ready.' })).toBeVisible()
    // Kept encoded, not as plain text.
    const stored = await page.evaluate(() => localStorage.getItem('fa-tools:cs-login') ?? '')
    expect(stored).toMatch(/^"~/)
    expect(stored).not.toContain('123456')

    await page.goto('./#/cs-dial')
    await expect(page.getByText('Add your CS login to quick dial')).toHaveCount(0)
    await expect(page.getByText('Logged in as 123456')).toBeVisible()
    let steps = await openSteps(page, 'Calling in sick')
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456;%2332`,
    )
    // The sketch of the call screen hides the password characters.
    await expect(steps).toContainText('••••123456')
    await expect(steps).not.toContainText('2219')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    steps = await openSteps(page, 'Change Phone Number')
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456;41`,
    )

    // Kept after a reload.
    await page.goto('./#/settings')
    await page.reload()
    await expect(page.getByLabel('Employee number')).toHaveValue('123456')
  })

  test('Call CS dials the number, and the login when it is set', async ({ page }) => {
    await page.goto('./#/cs-dial')
    // Call CS is first, then Departments, then Main menu.
    const titles = await page.locator('h2.group-title').allTextContents()
    expect(titles[0]).toMatch(/^Departments/)
    expect(titles.at(-1)).toBe('Main menu')
    await page.getByRole('button', { name: `Call CS, ${PHONE}` }).click()
    let steps = page.getByRole('dialog', { name: 'How to Call CS' })
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute('href', `tel:${DIAL}`)
    await expect(steps).not.toContainText('Press pound for')

    await setLogin(page)
    await page.goto('./#/cs-dial')
    await page.getByRole('button', { name: `Call CS, ${PHONE}` }).click()
    steps = page.getByRole('dialog', { name: 'How to Call CS' })
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456`,
    )
    await expect(steps).not.toContainText('Press pound for')
  })

  test('a pinned choice shows under Pinned, first, and stays after a reload', async ({ page }) => {
    await page.goto('./#/cs-dial')
    await page.getByRole('button', { name: 'Pin Calling in sick to the top' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'pinned to the top' })).toBeVisible()
    await page.reload()
    const pinned = page.getByRole('region', { name: 'Pinned' })
    await expect(page.locator('h2.group-title').first()).toHaveText('Pinned')
    await expect(pinned.locator('button.choice')).toHaveCount(1)
    await expect(pinned).toContainText('Departments › Crew Scheduling')
    // It also stays in its own menu.
    await expect(choice(page, 'Calling in sick')).toHaveCount(2)
    await pinned.getByRole('button', { name: 'Pin Calling in sick to the top' }).click()
    await expect(pinned).toHaveCount(0)
  })

  test('Crew Tracking asks for the fleet type, then dials it after the menu keys', async ({
    page,
  }) => {
    await setLogin(page)
    await page.goto('./#/cs-dial')
    const name = 'Crew Tracking: Sequences Currently in Progress'
    await choice(page, name).click()
    const picker = page.getByRole('dialog', { name: `Choose the fleet type for ${name}` })
    await expect(picker.getByRole('button', { name: /^A320/ })).toBeVisible()
    await expect(picker.getByRole('link', { name: 'Dial' })).toHaveCount(0)
    await picker.getByRole('button', { name: /^737/ }).click()
    const steps = page.getByRole('dialog', { name: `How to quick dial ${name}` })
    await expect(steps).toContainText('When you hear Please enter 3 char… (737)')
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456;%232;737`,
    )
    // Change goes back to the list.
    await steps.getByRole('button', { name: 'Change' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^A321/ }).click()
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456;%232;321`,
    )
  })

  test('a choice under Crew Tracking sends the fleet, then its own key', async ({ page }) => {
    await setLogin(page)
    await page.goto('./#/cs-dial')
    await choice(page, 'Change min LO rest').click()
    await page.getByRole('dialog').getByRole('button', { name: /^777/ }).click()
    const steps = page.getByRole('dialog', { name: 'How to quick dial Change min LO rest' })
    await expect(steps).toContainText('This sends # → 2.')
    await expect(steps).toContainText('When you hear the next menu')
    await expect(steps.getByRole('link', { name: 'Dial' })).toHaveAttribute(
      'href',
      `tel:${DIAL};2219123456;%232;777;1`,
    )
  })

  test('search finds a choice and shows the menus it is in', async ({ page }) => {
    await page.goto('./#/cs-dial')
    await page.getByRole('searchbox', { name: 'Search the phone tree' }).fill('sick')
    await expect(page.locator('section button.choice')).toHaveCount(1)
    await expect(choice(page, 'Calling in sick')).toContainText('Departments › Crew Scheduling')
    await page.getByRole('searchbox', { name: 'Search the phone tree' }).fill('zzz')
    await expect(page.getByText('No menu choice matches “zzz”.')).toBeVisible()
  })

  test('shows a newer phone tree from GitHub', async ({ page }) => {
    const tree = readFileSync('content/cs-dial/phone-tree.toml', 'utf8').replace(
      '\n"#32" = "Calling in sick"',
      '\n"#32" = { name = "Calling in sick", note = "Call 2 hours before sign-in." }',
    )
    await page.route('https://content.test/content/cs-dial/phone-tree.toml', (route) =>
      route.fulfill({ body: tree, contentType: 'text/plain' }),
    )
    await page.goto('./#/cs-dial')
    await expect(choice(page, 'Calling in sick')).toContainText('Call 2 hours before sign-in.')
  })

  const phones = [
    {
      phone: 'iPhone',
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      button: 'Dial',
      sketch: false,
    },
    {
      phone: 'Android',
      ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
      button: 'Yes',
      sketch: true,
    },
  ]
  for (const { phone, ua, button, sketch } of phones) {
    test.describe(phone, () => {
      test.use({ userAgent: ua })

      test(`the steps say what to tap on ${phone}`, async ({ page }) => {
        await setLogin(page)
        await page.goto('./#/cs-dial')
        const steps = await openSteps(page, 'Calling in sick')
        await expect(steps).toContainText('Welcome to American Airlines')
        await expect(steps).toContainText(`tap ${button}`)
        await expect(steps).toContainText('Press pound for')
        await expect(steps).toContainText(`tap ${button} again`)
        if (sketch) await expect(steps).toContainText('Send the following tones?')
        else await expect(steps).not.toContainText('Send the following tones?')
      })
    })
  }
})
