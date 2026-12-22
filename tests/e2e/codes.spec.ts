import { expect, test } from './fixtures'

test.describe('Removal Codes', () => {
  test('enter a code to see its add and removal, and if it is paid', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox').fill('removal code')
    await page
      .getByRole('link', { name: /Removal Codes/ })
      .first()
      .click()
    await expect(page).toHaveURL(/#\/codes$/)

    // With an empty box, all codes show by group.
    await expect(page.getByRole('heading', { name: 'Cancellation' })).toBeVisible()

    const box = page.getByLabel('Code', { exact: true })
    await box.fill('ev')
    const result = page.getByRole('article')
    await expect(result.getByRole('heading', { name: 'EV' })).toBeVisible()
    await expect(result).toContainText('ETB')
    const add = result.getByRole('region', { name: 'Table of common codes: Add' })
    const removal = result.getByRole('region', { name: 'Table of common codes: Removal' })
    const decs = result.getByRole('region', { name: 'DECS code list: Add and removal' })
    await expect(decs).toContainText('An assignment traded between Reserves')
    await expect(add).toContainText('Reserve Flight Attendants Trade Like-Like Reserve Assignments')
    await expect(add).toContainText('Paid')
    await expect(removal).toContainText('Unpaid')

    // A note from the table, and pay with more words.
    await box.fill('XP')
    await expect(result).toContainText('actual flying and value of the sequence')
    await box.fill('OR')
    await expect(
      result.getByRole('region', { name: 'Table of common codes: Removal' }),
    ).toContainText('Unpaid (but Reserve credit)')

    // Words find codes; a tap shows one.
    await box.fill('sick')
    await page.getByRole('button', { name: /^SK / }).click()
    await expect(box).toHaveValue('SK')
    await expect(result).toContainText('Sick Call (if you have sick time)')

    // A code only in the DECS code list, with the dues obligation.
    await box.fill('m3')
    await expect(result).toContainText('Medical Leave of Absence Pre-Birth Maternity Leave')
    await expect(result).toContainText('APFA dues obligation: No')
    await expect(result).not.toContainText('Table of common codes')

    await box.fill('Q9')
    await expect(page.getByText('No code “Q9” in the list.')).toBeVisible()
    await page.getByRole('button', { name: 'Clear the code' }).click()
    await expect(box).toHaveValue('')
    await expect(box).toBeFocused()

    await expect(page.getByRole('link', { name: 'apfa.org' })).toHaveAttribute(
      'href',
      'https://www.apfa.org/codes/',
    )
  })
})
