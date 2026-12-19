import { expect, test } from './fixtures'

test('manifest is linked and served', async ({ page }) => {
  await page.goto('./')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const response = await page.request.get(href!)
  expect(response.ok()).toBe(true)
  const manifest = await response.json()
  expect(manifest.name).toBe('FA Tools')
  expect(manifest.start_url).toBe('/fa-tools/')
})

test('service worker registers and the app loads offline', async ({ page, context }) => {
  await page.goto('./')
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return registration.scope
  })
  expect(scope.endsWith('/fa-tools/')).toBe(true)

  // Reload once so the page is controlled by the service worker.
  await page.reload()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
  await context.setOffline(false)
})

test('coming back to the screen checks for updates, at most once in 30 minutes', async ({
  page,
}) => {
  // Count calls to registration.update(), and let the test set the page visibility.
  await page.addInitScript(() => {
    const w = window as unknown as { updateCalls: number; setVisible: (v: boolean) => void }
    w.updateCalls = 0
    const update = ServiceWorkerRegistration.prototype.update
    ServiceWorkerRegistration.prototype.update = function () {
      w.updateCalls++
      return update.call(this)
    }
    let state: DocumentVisibilityState = 'visible'
    Object.defineProperty(document, 'visibilityState', { get: () => state })
    w.setVisible = (v) => {
      state = v ? 'visible' : 'hidden'
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })
  await page.clock.install()
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  const calls = () =>
    page.evaluate(() => (window as unknown as { updateCalls: number }).updateCalls)
  const resume = async () => {
    await page.evaluate(() => {
      const w = window as unknown as { setVisible: (v: boolean) => void }
      w.setVisible(false)
      w.setVisible(true)
    })
  }
  const before = await calls()

  // Back after 5 minutes: too soon, no check.
  await page.clock.fastForward('05:00')
  await resume()
  expect(await calls()).toBe(before)

  // Back after 31 minutes in all: one check.
  await page.clock.fastForward('26:00')
  await resume()
  expect(await calls()).toBe(before + 1)

  // Back again at once: no second check.
  await resume()
  expect(await calls()).toBe(before + 1)
})
