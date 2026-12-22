import { expect, test, type Page } from './fixtures'

/** Settings on the "old phone". */
const OLD = {
  favorites: ['breaks', 'cba'],
  appearance: 'dark',
  'cba-pins': [
    { addr: '11.E', title: 'Hours of Service', text: 'Rest', at: '2026-12-01T00:00:00Z' },
  ],
  'contacts-base': 'MIA',
  'breaks-input': {
    breaks: 3,
    start: '22:00',
    gap: '5',
    arrival: '07:00',
    service: '1h',
    round5: true,
  },
  // Answers stay on the old phone.
  answers: {
    dutyday: {
      appId: 'dutyday',
      label: 'Door closed by',
      value: '17:35',
      note: '',
      state: 'info',
      at: '2026-12-01T00:00:00Z',
    },
  },
}

async function setStorage(page: Page, data: Record<string, unknown>) {
  await page.evaluate((all) => {
    for (const [k, v] of Object.entries(all))
      localStorage.setItem(`fa-tools:${k}`, JSON.stringify(v))
  }, data)
}

const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(`fa-tools:${k}`) ?? 'null'), key)

/** Shares the settings from Settings and returns the copied link (no share sheet in the test). */
async function shareSettings(page: Page): Promise<string> {
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'Save settings link' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Link copied' })).toBeVisible()
  return page.evaluate(() => navigator.clipboard.readText())
}

/** A new phone: the same browser with empty storage. */
async function newPhone(page: Page) {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
}

test.describe('Move to a new phone', () => {
  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // Desktop Chrome may have a share sheet; the test copies the link instead.
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'share', { value: undefined })
    })
    await page.goto('./')
    await setStorage(page, OLD)
  })

  test('the link opens an import screen that sets the settings', async ({ page }) => {
    const link = await shareSettings(page)
    expect(link).toMatch(/\/#\/import\/1\.[A-Za-z0-9_-]+$/)

    await newPhone(page)
    await page.goto(link)
    await expect(page.getByRole('heading', { name: 'Import settings' })).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveText([
      '2 favorite tools',
      '1 pinned contract place',
      'Appearance: Dark',
      'Your values in Breaks Calc',
    ])
    await page.getByRole('button', { name: 'Import' }).click()

    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
    expect(new URL(page.url()).hash).toBe('#/')
    expect(await stored(page, 'favorites')).toEqual(OLD.favorites)
    expect(await stored(page, 'breaks-input')).toEqual(OLD['breaks-input'])
    expect(await stored(page, 'answers')).toBeNull()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('.cards .addr')).toHaveText(['CBA 11.E'])
    // The link has only the place: the title and text come from the contract on this phone.
    await expect(page.locator('.cards')).not.toContainText('Rest')
    await expect(page.locator('.cards')).toContainText('Hours of Service')
  })

  test('the installed app imports a pasted link', async ({ page }) => {
    const link = await shareSettings(page)
    await newPhone(page)
    await page.goto('./#/settings')
    await page.getByRole('button', { name: 'Import settings' }).click()
    const field = page.getByLabel('Paste your settings link')
    const next = page.getByRole('button', { name: 'Next' })
    await expect(next).toBeDisabled()

    await field.fill('hello')
    await expect(page.getByText('This is not a settings link.')).toBeVisible()
    await expect(next).toBeDisabled()

    // The Paste button reads the clipboard; the text around the link does not matter.
    await page.evaluate((t) => navigator.clipboard.writeText(t), `My settings: ${link}`)
    await page.getByRole('button', { name: 'Paste' }).click()
    // Only the link stays in the field.
    await expect(field).toHaveValue(link)
    // A paste in the field does the same.
    await field.fill('')
    await field.focus()
    await page.keyboard.press('ControlOrMeta+V')
    await expect(field).toHaveValue(link)
    await expect(next).toBeEnabled()
    await next.click()
    await expect(page.getByRole('heading', { name: 'Import settings' })).toBeVisible()
    await page.getByRole('button', { name: 'Import' }).click()
    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
    expect(await stored(page, 'favorites')).toEqual(OLD.favorites)
    // The base chosen in Contacts stays on the old phone.
    expect(await stored(page, 'contacts-base')).toBeNull()
  })

  test('Cancel changes nothing; a broken link says so', async ({ page }) => {
    const link = await shareSettings(page)
    await newPhone(page)
    await page.goto(link)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
    expect(await stored(page, 'favorites')).toBeNull()

    await page.goto(link.slice(0, -8))
    await expect(page.getByText('This settings link is broken or not complete.')).toBeVisible()
    await page.getByRole('button', { name: 'Go to Apps' }).click()
    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
  })
})

test('the Welcome popup does not cover a settings link on a first visit', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('./#/import/1.broken')
  await expect(page.getByRole('heading', { name: 'Import settings' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await context.close()
})
