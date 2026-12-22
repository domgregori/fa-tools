import { expect, test, type Page } from './fixtures'

async function open(page: Page) {
  await page.goto('./')
  await page.getByRole('searchbox').fill('home base rest')
  await page
    .getByRole('link', { name: /Rest\/DoubleUp/ })
    .first()
    .click()
  await expect(page).toHaveURL(/#\/hbr$/)
  await expect(page.getByRole('heading', { name: 'Rest, double ups and VE' })).toBeVisible()
}

const answer = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`) }).click()

test.describe('Rest/DoubleUp', () => {
  test('a domestic Lineholder can waive to 11:30 to pick up a trip', async ({ page }) => {
    await open(page)
    await answer(page, 'Home base rest between two trips')
    await answer(page, 'Domestic')
    await answer(page, 'Lineholder')
    await answer(page, 'I waive to FAR rest')
    const result = page.locator('section.now.waive')
    await expect(result).toContainText('If you waive')
    await expect(result).toContainText('Waive to 11:30 between the trips')
    await expect(result).toContainText('10:00 + 1:30 = 11:30')
    await result.getByRole('link', { name: 'CBA 10.D.12.a' }).first().click()
    await expect(page).toHaveURL(/#\/cba\/10\.D\.12\.a$/)
  })

  test('a Reserve sees 12:00 home base rest and what a delay does', async ({ page }) => {
    await open(page)
    await answer(page, 'Home base rest between two trips')
    await answer(page, 'Domestic')
    await answer(page, 'Reserve')
    await answer(page, 'My rest, and what a delay does')
    const result = page.locator('section.now.rest')
    await expect(result).toContainText('Domestic Reserve: 12:00 home base rest')
    await expect(result).toContainText('you are FAR illegal for your next trip')
    await expect(result.getByRole('link', { name: 'Pay Protection' })).toHaveAttribute(
      'href',
      '#/pay',
    )
    // Change an earlier answer.
    await page.getByRole('button', { name: /Are you a Lineholder or a Reserve\?.*Reserve/ }).click()
    await answer(page, 'Lineholder')
    await expect(page.getByText('Domestic Lineholder: what do you want to know?')).toBeVisible()
  })

  test('a double up before the first trip blocks in needs the 30 minute buffer', async ({
    page,
  }) => {
    await open(page)
    await answer(page, 'A double up')
    await answer(page, 'No, the first trip is not finished')
    await expect(page.getByText('30 minutes between the trips')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await answer(page, 'Domestic, then domestic')
    const result = page.locator('section.now.limit')
    await expect(result).toContainText('Domestic, then domestic: 14:00 scheduled, 15:00 actual')
    await expect(result).toContainText('From 0600 to 2100 is 15:00')
  })

  test('domestic VE is up to 4 hours with 200% and 300% pay', async ({ page }) => {
    await open(page)
    await answer(page, 'Waive my duty limits in a delay')
    await answer(page, 'Domestic')
    const result = page.locator('section.now.ve')
    await expect(result).toContainText('Voluntary extension')
    await expect(result).toContainText('Domestic: up to 4 hours past your operational maximum')
    await expect(result).toContainText('Report 0500 to 1659: 15:00')
    await page.getByRole('button', { name: 'Start over' }).click()
    await expect(page.getByText('What do you want to check?')).toBeVisible()
  })
})
