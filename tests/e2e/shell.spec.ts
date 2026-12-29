import { readFileSync } from 'node:fs'
import { apps } from '../../src/apps/registry'
import { expect, test, type Page } from './fixtures'

async function openApp(page: Page) {
  await page.goto('./')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
}

const dutydayLink = (page: Page) => page.getByRole('link', { name: /Dutyday Calc/ })

test.beforeEach(async ({ page }) => {
  await openApp(page)
})

test.describe('tab bar', () => {
  test('each tab opens its page and marks itself as current', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Sections' })
    const appsTab = nav.getByRole('link', { name: 'Apps' })
    const settingsTab = nav.getByRole('link', { name: 'Settings' })
    const aboutTab = nav.getByRole('link', { name: 'About' })

    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(appsTab).toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')

    await settingsTab.click()
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
    await expect(settingsTab).toHaveAttribute('aria-current', 'page')
    await expect(appsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')

    await aboutTab.click()
    await expect(page.getByRole('heading', { name: 'About' })).toBeVisible()
    await expect(aboutTab).toHaveAttribute('aria-current', 'page')
    await expect(appsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')

    await appsTab.click()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(appsTab).toHaveAttribute('aria-current', 'page')
    await expect(settingsTab).not.toHaveAttribute('aria-current', 'page')
    await expect(aboutTab).not.toHaveAttribute('aria-current', 'page')
  })
})

test.describe('search', () => {
  test('filters tools, shows an empty state and clears', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search tools' })

    await search.fill('duty')
    await expect(dutydayLink(page)).toBeVisible()

    await search.fill('pay stub')
    await expect(dutydayLink(page)).toHaveCount(0)
    await expect(page.getByText(/^No tools match/)).toBeVisible()

    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(search).toHaveValue('')
    await expect(dutydayLink(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Clear search' })).toHaveCount(0)
  })
})

test.describe('favorites', () => {
  test('starring a tool marks it as favorite across reloads', async ({ page }) => {
    await dutydayLink(page).click()
    await expect(page.getByRole('heading', { name: 'Dutyday Calc' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)

    const addStar = page.getByRole('button', { name: 'Add Dutyday Calc to favorites' })
    await expect(addStar).toHaveAttribute('aria-pressed', 'false')
    await addStar.click()
    await expect(
      page.getByRole('button', { name: 'Remove Dutyday Calc from favorites' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('link', { name: 'Apps' }).click()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(dutydayLink(page)).toContainText(', favorite')

    await page.reload()
    await expect(dutydayLink(page)).toContainText(', favorite')

    await dutydayLink(page).click()
    const removeStar = page.getByRole('button', { name: 'Remove Dutyday Calc from favorites' })
    await expect(removeStar).toHaveAttribute('aria-pressed', 'true')
    await removeStar.click()
    await expect(
      page.getByRole('button', { name: 'Add Dutyday Calc to favorites' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })
})

test.describe('appearance', () => {
  test('theme choice applies to the document and persists', async ({ page }) => {
    await page.goto('./#/settings')
    const group = page.getByRole('radiogroup', { name: 'Appearance' })
    const dark = group.getByRole('radio', { name: 'Dark' })
    const light = group.getByRole('radio', { name: 'Light' })
    const system = group.getByRole('radio', { name: 'Match phone' })

    await dark.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(dark).toHaveAttribute('aria-checked', 'true')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(
      page.getByRole('radiogroup', { name: 'Appearance' }).getByRole('radio', { name: 'Dark' }),
    ).toHaveAttribute('aria-checked', 'true')

    await light.click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(light).toHaveAttribute('aria-checked', 'true')

    await system.click()
    await expect(system).toHaveAttribute('aria-checked', 'true')
    expect(await page.locator('html').evaluate((el) => el.getAttribute('data-theme'))).toBeNull()
  })
})

test.describe('search while typing', () => {
  test('hides the tab bar while the field has focus; Search key closes it', async ({ page }) => {
    const tabs = page.getByRole('navigation', { name: 'Sections' })
    const field = page.getByRole('searchbox', { name: 'Search tools' })
    await expect(tabs).toBeVisible()

    await field.click()
    await field.fill('duty')
    await expect(tabs).toBeHidden()
    await expect(page.getByRole('link', { name: /Dutyday Calc/ })).toBeInViewport()

    // Clear keeps the field focused (the keyboard stays up).
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('')

    await field.fill('duty')
    await field.press('Enter')
    await expect(field).not.toBeFocused()
    await expect(tabs).toBeVisible()
    await expect(field).toHaveValue('duty')
  })
})

test.describe('last answer', () => {
  test('shows no card when empty and the stored answer when present', async ({ page }) => {
    await expect(page.getByRole('region', { name: 'Cards' })).toHaveCount(0)

    await page.evaluate(() => {
      localStorage.setItem(
        'fa-tools:last-answer',
        JSON.stringify({
          appId: 'dutyday',
          label: 'Door closed by',
          value: '17:35',
          note: 'DFW time',
          state: 'legal',
          at: '2026-01-01T00:00:00Z',
        }),
      )
    })
    await page.reload()

    await expect(page.getByText('17:35')).toBeVisible()
    await expect(page.getByText('Legal', { exact: true })).toBeVisible()
  })

  test('swipe hides the card; a new answer shows it again', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem(
        'fa-tools:answers',
        JSON.stringify({
          dutyday: {
            appId: 'dutyday',
            label: 'Door closed by',
            value: '17:35',
            note: 'DFW time',
            state: 'info',
            at: '2026-01-01T00:00:00Z',
          },
        }),
      )
    })
    await page.reload()

    const card = page.locator('.swipe')
    await expect(card).toBeVisible()
    // Scroll to the end: the list of tools can push the card under the search bar at the bottom.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    const box = (await card.boundingBox())!
    const y = box.y + box.height / 2
    // A short drag snaps back and does not open the tool.
    await page.mouse.move(box.x + box.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 - 40, y, { steps: 8 })
    await page.mouse.up()
    await expect(page).not.toHaveURL(/#\/dutyday/)
    await expect(card).toBeVisible()

    // A long drag hides it, and it stays hidden after a reload.
    await page.mouse.move(box.x + box.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(box.x - box.width / 2, y, { steps: 12 })
    await page.mouse.up()
    await expect(card).toHaveCount(0)
    await expect(page).not.toHaveURL(/#\/dutyday/)
    await page.reload()
    await expect(page.getByText('17:35')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Cards' })).toHaveCount(0)

    // A new Dutyday answer shows the card again.
    await page.goto('./#/dutyday')
    await page.getByRole('radio', { name: /^Domestic/ }).click()
    await page.getByRole('radio', { name: /^No/ }).click()
    await page.getByLabel('Which station did you sign in at?', { exact: true }).fill('DFW')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('What time did you sign in?', { exact: true }).fill('0600')
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByLabel('What is the block time of the last leg?', { exact: true }).fill('130')
    await page.getByRole('button', { name: 'Show answer', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Door closed by' })).toBeVisible()
    await page.goto('./#/')
    await expect(page.locator('.swipe')).toBeVisible()
  })

  test('Hide button works from the keyboard', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem(
        'fa-tools:answers',
        JSON.stringify({
          dutyday: {
            appId: 'dutyday',
            label: 'Door closed by',
            value: '17:35',
            note: '',
            state: 'info',
            at: '2026-01-01T00:00:00Z',
          },
        }),
      )
    })
    await page.reload()
    await page.getByRole('button', { name: 'Hide Dutyday Calc answer' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.swipe')).toHaveCount(0)
  })
})

test.describe('about', () => {
  test('Check for Updates reports the latest version, or no connection when offline', async ({
    page,
    context,
  }) => {
    await page.goto('./#/about')
    await page.evaluate(() => navigator.serviceWorker.ready)
    // The worker registers after load; wait until the app has its registration.
    await page.reload()
    await page.evaluate(() => navigator.serviceWorker.ready)

    const button = page.getByRole('button', { name: 'Check for Updates' })
    await button.click()
    await expect(page.getByRole('status')).toHaveText('You have the latest version.', {
      timeout: 20000,
    })

    await context.setOffline(true)
    await button.click()
    await expect(page.getByRole('status')).toHaveText(
      'No connection. Try again when you are online.',
    )
    await context.setOffline(false)
  })

  test('links to Donate and an issue email', async ({ page }) => {
    await page.goto('./#/about')

    await page.getByRole('link', { name: 'Donate', exact: true }).click()
    await expect(page).toHaveURL(/#\/donate$/)
    await page.goto('./#/about')

    const contact = page.getByRole('link', { name: 'Contact me here' })
    const href = await contact.getAttribute('href')
    expect(
      href?.startsWith('mailto:dom.gregori+fatools@gmail.com?subject=FA%20Tools%20Issue'),
    ).toBe(true)
  })
})

test.describe('routing', () => {
  test('an unknown hash route falls back to the Apps page', async ({ page }) => {
    await page.goto('./#/nope')

    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible()
  })
})

test.describe('share', () => {
  test('the row in About opens the Share App tool', async ({ page }) => {
    await page.goto('./#/about')
    await page.getByRole('link', { name: 'Share App with another FA' }).click()
    await expect(page).toHaveURL(/#\/share$/)
    await expect(page.getByRole('img', { name: 'QR code for the FA Tools link' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send link' })).toBeVisible()
  })
})

test('About shows the version from the VERSION file', async ({ page }) => {
  const version = readFileSync('VERSION', 'utf8').trim()
  await page.goto('./#/about')
  const row = page.getByRole('listitem').filter({ hasText: 'Version' })
  await expect(row).toContainText(version)
})

test('Text size makes text and app icons larger, and is kept', async ({ page }) => {
  const tile = page.locator('.tile').first()
  const before = (await tile.boundingBox())!.width
  const rootSize = () =>
    page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
  const base = await rootSize()

  await page.goto('./#/settings')
  const group = page.getByRole('radiogroup', { name: 'Text size' })
  await expect(group.getByRole('radio', { name: 'Default' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await group.getByRole('radio', { name: 'Largest' }).click()
  await expect(group.getByRole('radio', { name: 'Largest' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'largest')
  expect(await rootSize()).toBeCloseTo(base * 1.35, 0)

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'largest')
  await page.goto('./')
  expect((await tile.boundingBox())!.width).toBeCloseTo(before * 1.35, 0)
  // The tab bar grows too: 10px labels become 13.5px.
  await expect(page.locator('.tab').first()).toHaveCSS('font-size', '13.5px')

  await page.goto('./#/settings')
  await page
    .getByRole('radiogroup', { name: 'Text size' })
    .getByRole('radio', { name: 'Default' })
    .click()
  await expect(page.locator('html')).not.toHaveAttribute('data-text-size')
})

test.describe('tool list on Apps', () => {
  test('one row shows; the others open and close, and stay open after a reload', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openApp(page)
    const grid = page.locator('#tool-grid')
    const icons = grid.getByRole('listitem')
    const columns = await grid.evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
    )
    // The first open shows every tool.
    // Dev tools show only in dev mode.
    const total = apps.filter((a) => !a.dev).length
    expect(total).toBeGreaterThan(columns)
    await expect(icons).toHaveCount(total)
    const fewer = page.getByRole('button', { name: 'Show fewer tools' })
    await expect(fewer).toHaveAttribute('aria-expanded', 'true')

    // One row, kept after a reload.
    await fewer.click()
    await expect(icons).toHaveCount(columns)
    const all = page.getByRole('button', { name: 'Show all tools' })
    await expect(all).toHaveAttribute('aria-expanded', 'false')
    await page.reload()
    await expect(icons).toHaveCount(columns)

    await all.click()
    await expect(icons).toHaveCount(total)
    await page.reload()
    await expect(icons).toHaveCount(total)
    await fewer.click()

    // A search shows every match, also a tool past the first row, and no button.
    await page.getByRole('searchbox').fill('codes')
    await expect(page.getByRole('link', { name: /Removal Codes/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Show all/ })).toHaveCount(0)
  })
})

test.describe('Share App and Donate', () => {
  test('always last on Apps, with no favorite star, and open their simple pages', async ({
    page,
  }) => {
    await page.goto('./')
    // Even when an old list names them, they are not favorites.
    await page.evaluate(() =>
      localStorage.setItem('fa-tools:favorites', JSON.stringify(['donate', 'contacts'])),
    )
    await page.reload()
    // All the tools show on the first open.
    const names = await page
      .locator('#tool-grid li')
      .evaluateAll((lis) => lis.map((li) => li.textContent?.replace(', favorite', '').trim()))
    expect(names[0]).toBe('Contacts')
    expect(names.slice(-2)).toEqual(['Share App', 'Donate'])

    await page.getByRole('link', { name: 'Share App' }).click()
    await expect(page).toHaveURL(/#\/share$/)
    await expect(page.getByRole('img', { name: 'QR code for the FA Tools link' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send link' })).toBeVisible()
    await expect(page.getByRole('button', { name: /favorites/ })).toHaveCount(0)
    // A shimmer moves over the code, but not with Reduce Motion.
    const shine = () =>
      page
        .locator('.qr-wrap')
        .evaluate(
          (el) =>
            getComputedStyle(el, '::after').display !== 'none' && el.classList.contains('shimmer'),
        )
    expect(await shine()).toBe(true)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await shine()).toBe(false)
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    await page.goto('./#/donate')
    const ways = page.getByRole('list', { name: 'Ways to donate' }).getByRole('link')
    await expect(ways).toHaveText(['', 'PayPal', 'Cash App', 'Ko-fi'])
    await expect(page.getByRole('link', { name: 'Venmo' })).toHaveAttribute('href', /venmo\.com/)
    await expect(page.getByRole('link', { name: 'PayPal' })).toHaveAttribute(
      'href',
      'https://paypal.me/domgregori',
    )
    await expect(page.getByRole('link', { name: 'Cash App' })).toHaveAttribute(
      'href',
      'https://cash.app/$DomGregori',
    )
    await expect(page.getByRole('link', { name: 'Ko-fi' })).toHaveAttribute(
      'href',
      'https://ko-fi.com/dom_g',
    )
    await expect(page.getByRole('link', { name: 'Ko-fi' })).toHaveAttribute('target', '_blank')
    await expect(page.getByRole('button', { name: /favorites/ })).toHaveCount(0)
  })
})

test.describe('link to a tool', () => {
  test('#/showapp/<id> marks the tool on Apps until a tool opens', async ({ page }) => {
    // The grid shows one row, but the linked tool still shows.
    await page.evaluate(() => localStorage.setItem('fa-tools:home-tools-open', 'false'))
    await page.goto('about:blank')
    await page.goto('./#/showapp/links')
    await expect(page).toHaveURL(/#\/$/)
    const links = page.locator('li[data-app="links"] a')
    await expect(links).toHaveClass(/spot/)
    await expect(links).toBeInViewport()
    await expect(page.locator('a.spot')).toHaveCount(1)
    // All tools show, so the button folds them; then it can show them again.
    const more = page.getByRole('button', { name: /Show (fewer|all) tools/ })
    await expect(more).toHaveText(/Show fewer tools/)
    await more.click()
    await expect(links).toHaveCount(0)
    await more.click()
    await expect(links).toHaveClass(/spot/)

    // Another tool opens: the mark stops, also after Back.
    await dutydayLink(page).click()
    await expect(page).toHaveURL(/#\/dutyday$/)
    await expect(page.getByRole('heading', { name: 'Dutyday Calc' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
    await expect(page.locator('a.spot')).toHaveCount(0)
  })

  test('the link also works in an app that is open already', async ({ page }) => {
    await page.evaluate(() => (location.hash = '#/showapp/links'))
    await expect(page).toHaveURL(/#\/$/)
    await expect(page.locator('li[data-app="links"] a')).toHaveClass(/spot/)
  })

  test('a link to an unknown tool, or a broken link, opens Apps with no mark', async ({ page }) => {
    for (const hash of ['#/showapp/nothing', '#/showapp/%E0']) {
      await page.goto('about:blank')
      await page.goto(`./${hash}`)
      await expect(page.getByRole('heading', { name: 'FA Tools' })).toBeVisible()
      await expect(page.locator('a.spot')).toHaveCount(0)
    }
  })
})
