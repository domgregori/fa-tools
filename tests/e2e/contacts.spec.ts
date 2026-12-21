import { expect, test } from './fixtures'

test.describe('Contacts', () => {
  test('is found by searching "phone"', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('phone')
    await page
      .getByRole('link', { name: /Contacts/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/contacts$/)
    await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toBeVisible()
  })

  test('shows decoded numbers with Call and Email links', async ({ page }) => {
    await page.goto('./#/contacts')
    await expect(page.getByRole('heading', { name: /Scheduling/ })).toBeVisible()
    const call = page.getByRole('link', { name: 'Call Crew Scheduling (sample)' })
    await expect(call).toHaveAttribute('href', 'tel:+15550100100')
    await expect(page.getByRole('link', { name: 'Email Crew Tracking (sample)' })).toHaveAttribute(
      'href',
      'mailto:tracking@example.com',
    )
    // The encoded text never shows on the page.
    await expect(page.getByText(/~[A-Za-z0-9_-]{8,}/)).toHaveCount(0)
  })

  test('filters by base and keeps the choice; contacts with no base show for each base', async ({
    page,
  }) => {
    await page.goto('./#/contacts')
    await page.getByRole('button', { name: 'CLT' }).click()
    await expect(page.getByRole('button', { name: 'CLT' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('Hotel Desk (sample)')).toBeVisible()
    await expect(page.getByText('Crew Scheduling (sample)')).toBeVisible()
    await expect(page.getByText('APFA DFW Base (sample)')).toHaveCount(0)

    await page.reload()
    await expect(page.getByRole('button', { name: 'CLT' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('search matches name, group and notes, and has an empty state', async ({ page }) => {
    await page.goto('./#/contacts')
    const search = page.getByRole('searchbox', { name: 'Search contacts' })
    await search.fill('layover')
    await expect(page.locator('.contact')).toHaveCount(1)
    await expect(page.getByText('Hotel Desk (sample)')).toBeVisible()

    await search.fill('no such contact')
    await expect(page.getByText('No contact matches “no such contact”.')).toBeVisible()
    await page.getByRole('button', { name: 'Show all contacts' }).click()
    await expect(page.locator('.contact')).toHaveCount(6)
  })
})
