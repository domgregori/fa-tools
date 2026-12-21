import { expect, test } from './fixtures'

const card = (page: import('@playwright/test').Page) => page.locator('section.now')
const trail = (page: import('@playwright/test').Page) =>
  page.getByRole('list', { name: 'Your answers' })

test.describe('Flow Chart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./#/flow')
  })

  test('answers move down the chart, and an earlier answer can be changed', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Demo – Ready to board?' })).toBeVisible()
    await expect(card(page)).toContainText('Is the cabin ready for boarding?')
    await expect(trail(page)).toHaveCount(0)

    await page.getByRole('button', { name: 'No', exact: true }).click()
    await expect(card(page)).toContainText('What is missing?')
    await expect(trail(page).getByRole('listitem')).toHaveCount(1)
    await expect(trail(page)).toContainText('No')

    // A plain step: a Next button, then a loop back to the first question.
    await page.getByRole('button', { name: 'Catering', exact: true }).click()
    await expect(card(page)).toContainText('Call the catering team')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(card(page)).toContainText('Is the cabin ready for boarding?')
    await expect(trail(page).getByRole('listitem')).toHaveCount(3)

    // Tap the first answer: back to that question, later answers gone.
    await trail(page).getByRole('button').first().click()
    await expect(card(page)).toContainText('Is the cabin ready for boarding?')
    await expect(trail(page)).toHaveCount(0)
  })

  test('reaches an end card, and Start over goes back to the start', async ({ page }) => {
    await page.getByRole('button', { name: 'Yes', exact: true }).click()
    await page.getByRole('button', { name: 'Yes', exact: true }).click()
    await expect(card(page)).toContainText('Tell the gate agent to start boarding.')
    await expect(card(page)).toHaveClass(/end/)
    await expect(card(page).getByRole('button')).toHaveCount(0)

    await page.getByRole('button', { name: 'Start over' }).click()
    await expect(card(page)).toContainText('Is the cabin ready for boarding?')
    await expect(page.getByRole('button', { name: 'Start over' })).toHaveCount(0)
  })

  test('with reduced motion the next card shows at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.getByRole('button', { name: 'No', exact: true }).click()
    const style = await card(page).evaluate((el) => getComputedStyle(el).filter)
    expect(style).toBe('none')
  })

  test('is found by searching "flow"', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('searchbox', { name: 'Search tools' }).fill('flow')
    await expect(page.getByRole('link', { name: /Flow Chart/ })).toBeVisible()
  })
})
