import { expect, test } from './fixtures'

test.describe('contract reader', () => {
  test('lists the sections, with the Letters collapsed until opened', async ({ page }) => {
    await page.goto('./#/cba')
    await expect(page.getByRole('link', { name: /^11\s*Hours of Service/ })).toBeVisible()
    const letter = page.getByRole('link', { name: /^L10\s*One-Time Ratification Bonus/ })
    await expect(letter).toBeHidden()

    await page.getByText('Letters of Agreement', { exact: false }).click()
    await expect(letter).toBeVisible()
    // The open state is remembered.
    await page.reload()
    await expect(letter).toBeVisible()
  })

  test('search shows Letter matches in their own group, under the contract', async ({ page }) => {
    await page.goto('./#/cba')
    await page.getByRole('searchbox', { name: 'Search the contract' }).fill('furlough')
    const contract = page.getByRole('list', { name: /^Contract/ })
    const loa = page.getByRole('list', { name: /^Letters of Agreement/ })
    await expect(contract.getByText(/CBA \d/).first()).toBeVisible()
    await expect(loa.getByText(/CBA L\d/).first()).toBeVisible()
    await expect(contract.getByText(/CBA L\d/)).toHaveCount(0)
    const [top1, top2] = await Promise.all([contract.boundingBox(), loa.boundingBox()])
    expect(top2!.y).toBeGreaterThan(top1!.y)

    await page.getByRole('searchbox', { name: 'Search the contract' }).fill('on-duty all-nighter')
    await expect(contract.getByText(/CBA 11\.L/).first()).toBeVisible()
  })

  test('a section opened from the search marks the search words until Clear', async ({ page }) => {
    await page.goto('./#/cba')
    const search = page.getByRole('searchbox', { name: 'Search the contract' })
    await search.fill('furlough')
    await page
      .getByRole('list', { name: /^Contract/ })
      .getByRole('link')
      .first()
      .click()
    const marks = page.locator('.body mark')
    await expect(marks.first()).toBeInViewport()
    await expect(marks.first()).toHaveText(/furlough/i)
    await expect(page.getByText('Search words marked:')).toBeVisible()

    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(marks).toHaveCount(0)
    await expect(page.getByText('Search words marked:')).toHaveCount(0)
    await page.getByRole('link', { name: 'All sections' }).click()
    await expect(search).toHaveValue('')
  })

  test('the back arrow in the place bar returns to the results, at the same place', async ({
    page,
  }) => {
    await page.goto('./#/cba')
    const search = page.getByRole('searchbox', { name: 'Search the contract' })
    await search.fill('vacation')
    const results = page.getByRole('list', { name: /^Contract/ }).getByRole('link')
    const result = results.nth(8)
    await result.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(200)
    await result.click()
    await expect(page).toHaveURL(/#\/cba\/.+/)
    // During a search the top link goes back to the results too.
    await expect(page.getByRole('link', { name: 'Search results' })).toBeVisible()

    const back = page.getByRole('button', { name: 'Back to search results' })
    await page.evaluate(() => window.scrollBy(0, 400))
    await expect(page.locator('.pos.shown')).toBeVisible()
    await back.click()
    await expect(page).toHaveURL(/#\/cba$/)
    await expect(search).toHaveValue('vacation')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 50)

    // After a link to another section, the arrow opens the list (no step back through each one).
    await page.goto('./#/cba')
    await search.fill('vacation')
    await results.first().click()
    await page.goto('./#/cba/9')
    await page.getByRole('link', { name: 'Search results' }).click()
    await expect(page).toHaveURL(/#\/cba$/)
  })

  test('without a search the place bar has no back arrow', async ({ page }) => {
    await page.goto('./#/cba/11.D.1.a')
    await expect(page.locator('.pos.shown')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back to search results' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'All sections' })).toBeVisible()
  })

  test('a section opened without a search has no marks', async ({ page }) => {
    await page.goto('./#/cba/11')
    await expect(page.locator('[id="sec-title"]')).toBeVisible()
    await expect(page.locator('.body mark')).toHaveCount(0)
  })

  test('a reference link opens the paragraph and the pill shows where you are', async ({
    page,
  }) => {
    await page.goto('./#/cba/11.D.1.a')
    const target = page.locator('[id="p-11.D.1.a"]')
    await expect(target).toBeInViewport()
    await expect(target).toHaveClass(/hit/)
    // The linked paragraph pulses once it is in view.
    await expect(target).toHaveClass(/flash/)
    await expect(page.locator('.pos .pos-addr')).toHaveText('CBA 11.D.1.a')
    await expect(page.locator('.pos .pos-name')).toHaveText('Hours of Service')

    // Scrolling moves the pill on to later paragraphs.
    await page.locator('[id="p-11.E"]').scrollIntoViewIfNeeded()
    await page.locator('[id="p-11.E"]').evaluate((el) => el.scrollIntoView({ block: 'start' }))
    await expect(page.locator('.pos .pos-addr')).toHaveText(/^CBA 11\.E/)
  })

  test('Dutyday references link into the contract, and Back returns to Dutyday', async ({
    page,
  }) => {
    await page.goto('./#/dutyday')
    await page.getByRole('radio', { name: /^Domestic/ }).click()
    await page.getByRole('radio', { name: /^No/ }).click()
    await page.getByLabel('Which station did you sign in at?', { exact: true }).fill('DFW')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('What time did you sign in?', { exact: true }).fill('0600')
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

  test('the Implementation Timeline sits before the Letters and links into the contract', async ({
    page,
  }) => {
    await page.goto('./#/cba')
    await page.getByRole('link', { name: /Implementation Timeline/ }).click()
    await expect(page.getByRole('heading', { name: 'Implementation Timeline' })).toBeVisible()
    await expect(page.getByText('F.', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'CBA 3.D', exact: true }).click()
    await expect(page).toHaveURL(/#\/cba\/3\.D$/)
  })
})
