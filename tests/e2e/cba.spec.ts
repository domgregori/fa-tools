import { expect, test } from '@playwright/test'

test.describe('contract reader', () => {
  test('lists the sections and Letters, and search finds a paragraph', async ({ page }) => {
    await page.goto('./#/cba')
    await expect(page.getByRole('link', { name: /^11\s*Hours of Service/ })).toBeVisible()
    await expect(
      page.getByRole('link', { name: /^L10\s*One-Time Ratification Bonus/ }),
    ).toBeVisible()

    await page.getByRole('searchbox', { name: 'Search the contract' }).fill('on-duty all-nighter')
    const results = page.getByRole('list', { name: 'Search results' })
    await expect(results.getByText(/CBA 11\.L/).first()).toBeVisible()
  })

  test('a reference link opens the paragraph and the pill shows where you are', async ({
    page,
  }) => {
    await page.goto('./#/cba/11.D.1.a')
    const target = page.locator('[id="p-11.D.1.a"]')
    await expect(target).toBeInViewport()
    await expect(target).toHaveClass(/hit/)
    await expect(page.locator('.pos')).toHaveText('CBA 11.D.1.a')

    // Scrolling moves the pill on to later paragraphs.
    await page.locator('[id="p-11.E"]').scrollIntoViewIfNeeded()
    await page.locator('[id="p-11.E"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await expect(page.locator('.pos')).toHaveText(/^CBA 11\.E/)
  })

  test('Dutyday references link into the contract, and Back returns to Dutyday', async ({
    page,
  }) => {
    await page.goto('./#/dutyday')
    await page.getByRole('radio', { name: /^Domestic or Canada/ }).click()
    await page.getByLabel('What time do you sign in?', { exact: true }).fill('0600')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('What is the block time of the last leg?', { exact: true }).fill('130')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await page.getByRole('button', { name: 'Show calculation' }).click()

    await page.getByRole('link', { name: 'CBA 11.F.1' }).first().click()
    await expect(page).toHaveURL(/#\/cba\/11\.F\.1$/)
    await expect(page.locator('[id="p-11.F.1"]')).toBeInViewport()

    await page.getByRole('link', { name: 'Dutyday Calc' }).click()
    await expect(page).toHaveURL(/#\/dutyday$/)
  })

  test('wide tables with long text show as cards on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('./#/cba/14.D')
    const cell = page.locator('table.stack td[data-label="Max Actual On-Duty"]').first()
    await expect(cell).toHaveText('16:00')
    await expect(cell).toBeVisible()
  })
})
