import { expect, test } from '@playwright/test'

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
