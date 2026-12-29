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
    // One list: the common table's words win, so the DECS line for the same code does not show.
    const add = result.getByRole('region', { name: 'Add', exact: true })
    const removal = result.getByRole('region', { name: 'Removal', exact: true })
    await expect(result.getByRole('region')).toHaveCount(2)
    await expect(result).not.toContainText('An assignment traded between Reserves')
    await expect(result).not.toContainText('DECS code list')
    await expect(add).toContainText('Reserve Flight Attendants Trade Like-Like Reserve Assignments')
    await expect(add).toContainText('Paid')
    await expect(removal).toContainText('Unpaid')

    // A note from the table, and pay with more words.
    await box.fill('XP')
    await expect(result).toContainText('actual flying and value of the sequence')
    await box.fill('OR')
    await expect(result.getByRole('region', { name: 'Removal', exact: true })).toContainText(
      'Unpaid (but Reserve credit)',
    )

    // Words find codes; a tap shows one.
    await box.fill('sick')
    await page.getByRole('button', { name: /^SK / }).click()
    await expect(box).toHaveValue('SK')
    await expect(result).toContainText('Sick Call (if you have sick time)')

    // A code only in the DECS code list, with the dues obligation.
    await box.fill('m3')
    await expect(result).toContainText('Medical Leave of Absence Pre-Birth Maternity Leave')
    await expect(result).toContainText('APFA dues obligation: No')

    // The second meaning of a code that only the DECS list has stays.
    await box.fill('OF')
    await expect(result).toContainText('Reserve on Days Off, Out of Base Pick Up')
    await expect(result).toContainText('Office Duty Supervisor Flight Attendants')

    await box.fill('Q9')
    await expect(page.getByText('No code “Q9” in the list.')).toBeVisible()
    await page.getByRole('button', { name: 'Clear the code' }).click()
    await expect(box).toHaveValue('')
    await expect(box).toBeFocused()
  })
})
