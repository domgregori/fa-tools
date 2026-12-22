import { expect, test, type Page } from './fixtures'

const IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'

const installHelp = (page: Page) =>
  page.getByRole('region', { name: 'To use offline, add FA Tools to your Home Screen' })

async function freshStart(page: Page) {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
}

test.describe('install help on iPhone', () => {
  test.use({ userAgent: IOS })

  test('shows the Share steps and stays hidden after it is closed', async ({ page }) => {
    await freshStart(page)
    await expect(installHelp(page)).toContainText('Add to Home Screen')
    await page.getByRole('button', { name: 'Hide install help' }).click()
    await expect(installHelp(page)).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(installHelp(page)).toHaveCount(0)
  })

  test('says nothing when the app already runs from the Home Screen', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await freshStart(page)
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(installHelp(page)).toHaveCount(0)
  })
})

test.describe('install help on Android', () => {
  test.use({ userAgent: ANDROID })

  test('shows menu steps, then an Install button when the browser offers it', async ({ page }) => {
    await freshStart(page)
    await expect(installHelp(page)).toContainText('Install app')
    await page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true })
      Object.assign(e, {
        prompt: async () => {},
        userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
      })
      window.dispatchEvent(e)
    })
    const button = page.getByRole('button', { name: 'Install', exact: true })
    await expect(button).toBeVisible()
    await button.click()
    // The prompt can be used once; after it the card falls back to the menu steps.
    await expect(button).toHaveCount(0)
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await expect(installHelp(page)).toHaveCount(0)
  })
})

const browserCases = [
  {
    name: 'Chrome on iPhone',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1',
    text: 'Tap Share in the address bar.',
  },
  {
    name: 'Facebook in-app browser on iPhone',
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0.0]',
    text: 'Open in Safari',
  },
  {
    name: 'Samsung Internet',
    ua: 'Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
    text: 'Tap Add page to, then Home screen.',
  },
]

for (const c of browserCases) {
  test.describe(`install steps in ${c.name}`, () => {
    test.use({ userAgent: c.ua })

    test('shows the steps for this browser', async ({ page }) => {
      await freshStart(page)
      await expect(installHelp(page)).toContainText(c.text)
    })
  })
}

test('desktop browsers get no install help', async ({ page }) => {
  await freshStart(page)
  await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
  await expect(installHelp(page)).toHaveCount(0)
})

test('update banner asks before it reloads', async ({ page }) => {
  await freshStart(page)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('pwa:need-refresh')))
  const banner = page.getByRole('status').filter({ hasText: 'Update ready' })
  await expect(banner).toBeVisible()
  await expect(banner.getByRole('button', { name: 'Reload' })).toBeVisible()
  await banner.getByRole('button', { name: 'Not now' }).click()
  await expect(banner).toHaveCount(0)
})
