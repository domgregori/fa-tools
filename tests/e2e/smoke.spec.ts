import { expect, test } from './fixtures'

test('home page shows the app title', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
})
