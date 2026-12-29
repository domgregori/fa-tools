import { expect, test, type Page } from './fixtures'

async function pinHere(page: Page, addr: string) {
  await page.goto(`./#/cba/${addr}`)
  await expect(page.locator('.pos .pos-addr')).toHaveText(`CBA ${addr}`)
  // Wait for the pill's fade-in to end. While it slides in it sits under the title bar, and
  // Playwright would scroll the page to reach the button, which moves the pill to another place.
  await expect(page.locator('.pos')).toHaveCSS('transform', 'none')
  await expect(page.locator('.pos')).toHaveCSS('opacity', '1')
  const pin = page.getByRole('button', { name: `Pin CBA ${addr} to Apps` })
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
}

const cardAddrs = (page: Page) => page.locator('.cards .addr')

/** Waits until no card is still moving, so its box is its real place. */
const settle = (page: Page) => page.waitForFunction(() => document.getAnimations().length === 0)

test.describe('Cards on Apps: contract pins', () => {
  test('the pill pins its place to Apps, and the card opens it', async ({ page }) => {
    await pinHere(page, '11.D.1.a')
    await page.goto('./')
    const pinned = page.getByRole('region', { name: 'Cards' })
    await expect(pinned).toBeVisible()
    const card = pinned.getByRole('link', { name: /CBA 11\.D\.1\.a/ })
    await expect(card).toContainText('Hours of Service')
    // A short start of the paragraph shows on the card.
    await expect(card.locator('.text')).not.toBeEmpty()

    // A tap anywhere on the card opens it, also in the corner where the hidden keys are.
    // Scroll to the end first: the list of tools can push the card under the search bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const box = (await card.boundingBox())!
    await page.mouse.click(box.x + box.width - 12, box.y + 12)
    await expect(page).toHaveURL(/#\/cba\/11\.D\.1\.a$/)
    await expect(page.locator('[id="p-11.D.1.a"]')).toBeInViewport()
    await expect(page.locator('.pos')).toHaveCSS('transform', 'none')

    // The pill shows the place as pinned; a second tap unpins it.
    const pin = page.getByRole('button', { name: 'Pin CBA 11.D.1.a to Apps' })
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'false')
    await page.goto('./')
    await expect(page.getByRole('region', { name: 'Cards' })).toHaveCount(0)
  })

  test('the pin button cannot be reached while the pill is hidden', async ({ page }) => {
    await page.goto('./#/cba/11')
    await expect(page.locator('.pos')).not.toHaveClass(/shown/)
    await expect(page.getByRole('button', { name: /^Pin / })).toBeHidden()
  })

  test('more than one pin; drag moves a card, swipe unpins it, keys do both', async ({ page }) => {
    await pinHere(page, '11.D.1.a')
    await pinHere(page, '10.B')
    await pinHere(page, '11.E')
    // Tall enough that all three cards are on screen: a mouse drag starts only on the screen.
    await page.setViewportSize({ width: 1280, height: 1200 })
    await page.goto('./')
    // A new card goes on top.
    await expect(cardAddrs(page)).toHaveText(['CBA 11.E', 'CBA 10.B', 'CBA 11.D.1.a'])

    // Drag the last card to the top.
    const cards = page.locator('.cards li')
    await settle(page)
    const from = (await cards.nth(2).boundingBox())!
    const to = (await cards.nth(0).boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + 20)
    await page.mouse.down()
    for (let k = 1; k <= 10; k++) {
      await page.mouse.move(from.x + from.width / 2, from.y + 20 - ((from.y - to.y) * k) / 10)
    }
    await page.mouse.up()
    await expect(cardAddrs(page)).toHaveText(['CBA 11.D.1.a', 'CBA 11.E', 'CBA 10.B'])
    await expect(page.getByRole('status')).toHaveText('CBA 11.D.1.a moved to place 1 of 3')
    // The drag does not open the card.
    await expect(page).not.toHaveURL(/#\/cba/)

    // Keys: the focused button moves its card.
    await page.getByRole('button', { name: 'Move CBA 10.B up' }).focus()
    await page.keyboard.press('Enter')
    await expect(cardAddrs(page)).toHaveText(['CBA 11.D.1.a', 'CBA 10.B', 'CBA 11.E'])
    await expect(page.getByRole('button', { name: 'Move CBA 10.B up' })).toBeFocused()
    await expect(page.getByRole('button', { name: 'Move CBA 11.D.1.a up' })).toHaveCount(0)

    // Swipe the middle card away to unpin it.
    await settle(page)
    const mid = (await cards.nth(1).boundingBox())!
    await page.mouse.move(mid.x + 40, mid.y + mid.height / 2)
    await page.mouse.down()
    for (let k = 1; k <= 10; k++) {
      await page.mouse.move(mid.x + 40 + (mid.width * 0.6 * k) / 10, mid.y + mid.height / 2)
    }
    await page.mouse.up()
    await expect(cardAddrs(page)).toHaveText(['CBA 11.D.1.a', 'CBA 11.E'])
    await expect(page).not.toHaveURL(/#\/cba/)

    await page.getByRole('button', { name: 'Unpin CBA 11.E' }).focus()
    await page.keyboard.press('Enter')
    await expect(cardAddrs(page)).toHaveText(['CBA 11.D.1.a'])

    await page.reload()
    await expect(cardAddrs(page)).toHaveText(['CBA 11.D.1.a'])
  })

  test('a heading paragraph shows in Title Case on its card', async ({ page }) => {
    await pinHere(page, '14.C')
    await page.goto('./')
    await expect(page.locator('.cards .text')).toHaveText('International Pay')
  })

  test('answer cards and pins share one order, kept after a reload', async ({ page }) => {
    const answer = (appId: string, at: string, extra = {}) => ({
      appId,
      label: 'Answer',
      value: '12:00',
      note: '',
      state: 'info',
      at,
      ...extra,
    })
    await page.goto('./')
    await page.evaluate((all) => localStorage.setItem('fa-tools:answers', JSON.stringify(all)), {
      dutyday: answer('dutyday', '2026-01-02T00:00:00Z'),
      breaks: answer('breaks', '2026-01-01T00:00:00Z'),
    })
    await pinHere(page, '11.E')
    await page.goto('./')
    const names = () =>
      page
        .locator('.cards li')
        .evaluateAll((lis) => lis.map((li) => li.querySelector('.addr, .name')?.textContent))
    // All three are new: newest first, so the pin (made now) is on top.
    await expect.poll(names).toEqual(['CBA 11.E', 'Dutyday Calc', 'Breaks Calc'])

    // Move the pin to the bottom with the keys, past both answers.
    await page.getByRole('button', { name: 'Move CBA 11.E down' }).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expect.poll(names).toEqual(['Dutyday Calc', 'Breaks Calc', 'CBA 11.E'])
    await page.reload()
    await expect.poll(names).toEqual(['Dutyday Calc', 'Breaks Calc', 'CBA 11.E'])

    // A new answer from a tool whose card shows keeps its place.
    await page.evaluate(() => {
      const all = JSON.parse(localStorage.getItem('fa-tools:answers') ?? '{}')
      all.breaks.at = '2026-02-01T00:00:00Z'
      localStorage.setItem('fa-tools:answers', JSON.stringify(all))
    })
    await page.reload()
    await expect.poll(names).toEqual(['Dutyday Calc', 'Breaks Calc', 'CBA 11.E'])

    // Hide an answer. When it shows again with a new answer, it goes on top.
    await page.getByRole('button', { name: 'Hide Dutyday Calc answer' }).focus()
    await page.keyboard.press('Enter')
    await expect.poll(names).toEqual(['Breaks Calc', 'CBA 11.E'])
    await page.evaluate(() => {
      const all = JSON.parse(localStorage.getItem('fa-tools:answers') ?? '{}')
      all.dutyday = { ...all.dutyday, hidden: false, at: '2026-02-02T00:00:00Z' }
      localStorage.setItem('fa-tools:answers', JSON.stringify(all))
    })
    await page.reload()
    await expect.poll(names).toEqual(['Dutyday Calc', 'Breaks Calc', 'CBA 11.E'])
  })
})
