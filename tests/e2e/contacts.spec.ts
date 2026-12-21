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
    const call = page.getByRole('link', { name: 'Call Crew Tracking (sample)' })
    await expect(call).toHaveAttribute('href', 'tel:+15550100101')
    await expect(call).toHaveText('Call')
    await expect(page.getByText('+1 (555) 010-0101', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Email Crew Tracking (sample)' })).toHaveAttribute(
      'href',
      'mailto:tracking@example.com',
    )
    // The encoded text never shows on the page.
    await expect(page.getByText(/~[A-Za-z0-9_-]{8,}/)).toHaveCount(0)
  })

  test('a contact with two numbers has a line and a Call button for each', async ({ page }) => {
    await page.goto('./#/contacts')
    const row = page.locator('.contact', { hasText: 'Crew Scheduling (sample)' })
    await expect(row.locator('.number')).toHaveText(['+1 (555) 010-0100', '+1 (555) 010-0102;2'])
    await expect(
      row.getByRole('link', { name: 'Call Crew Scheduling (sample) at +1 (555) 010-0100' }),
    ).toHaveAttribute('href', 'tel:+15550100100')
    const second = row.getByRole('link', {
      name: 'Call Crew Scheduling (sample) at +1 (555) 010-0102;2',
    })
    await expect(second).toHaveAttribute('href', 'tel:+15550100102;2')
    await expect(second).toHaveText('Call …0102')
    await expect(row.getByRole('button', { name: /^Copy the number/ })).toHaveCount(2)
  })

  test('a note links to a tool; a link to a tool that is not in the app is plain text', async ({
    page,
  }) => {
    await page.goto('./#/contacts')
    const notes = page
      .locator('.contact', { hasText: 'Crew Scheduling (sample)' })
      .locator('.notes')
    await expect(notes).toHaveText('Open 24/7. CS Phone Tree · Contract')
    await expect(notes.getByRole('link')).toHaveCount(1)
    await notes.getByRole('link', { name: 'Contract' }).click()
    await expect(page).toHaveURL(/#\/cba\/11$/)
    // Back goes to Contacts, as with any link from one tool to another.
    await page.getByRole('link', { name: 'Contacts', exact: true }).click()
    await expect(page).toHaveURL(/#\/contacts$/)

    await page.getByRole('searchbox', { name: 'Search contacts' }).fill('phone tree')
    await expect(page.locator('.contact')).toHaveCount(1)
  })

  test('a base shows only its own contacts, and the choice is kept', async ({ page }) => {
    await page.goto('./#/contacts')
    await page.getByRole('button', { name: 'CLT' }).click()
    await expect(page.getByRole('button', { name: 'CLT' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.contact .name')).toHaveText([
      'Base Office (sample)',
      'Hotel Desk (sample)',
    ])

    await page.getByRole('button', { name: 'All bases' }).click()
    await expect(page.getByText('Crew Scheduling (sample)')).toBeVisible()
    await page.getByRole('button', { name: 'CLT' }).click()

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
    await expect(page.locator('.contact')).toHaveCount(7)
  })

  test('contacts with no group show first, under General', async ({ page }) => {
    await page.goto('./#/contacts')
    const first = page.locator('section').first()
    await expect(first.getByRole('heading')).toHaveText('General1')
    await expect(first.locator('.contact .name')).toHaveText(['Injury Desk (sample)'])
  })

  test('a pinned contact goes to the top, with each base, and stays after a reload', async ({
    page,
  }) => {
    await page.goto('./#/contacts')
    const pin = page.getByRole('button', { name: 'Pin Hotel Desk (sample) to the top' })
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')

    const first = page.locator('section').first()
    await expect(first.getByRole('heading')).toHaveText('Pinned1')
    await expect(first.locator('.contact .name')).toHaveText(['Hotel Desk (sample)'])
    // It moves: it is not in its own group too.
    await expect(page.getByText('Hotel Desk (sample)')).toHaveCount(1)
    await expect(page.getByRole('heading', { name: /^Hotels/ })).toHaveCount(0)

    // A pinned contact shows with each base; the search still filters it.
    await page.getByRole('button', { name: 'DFW', exact: true }).click()
    await expect(page.locator('.contact .name')).toHaveText([
      'Hotel Desk (sample)',
      'APFA DFW Base (sample)',
    ])
    await page.getByRole('button', { name: 'All bases' }).click()
    await page.getByRole('searchbox', { name: 'Search contacts' }).fill('tracking')
    await expect(page.locator('.contact .name')).toHaveText(['Crew Tracking (sample)'])

    await page.reload()
    await expect(page.locator('section').first().getByRole('heading')).toHaveText('Pinned1')
    await page.getByRole('button', { name: 'Pin Hotel Desk (sample) to the top' }).click()
    await expect(page.getByRole('heading', { name: /^Pinned/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /^Hotels/ })).toBeVisible()
  })
})
