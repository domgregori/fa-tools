import { readFileSync } from 'node:fs'
import { encode } from '../../src/lib/cipher'
import { mapSecrets, readContacts, writeContacts } from '../../src/apps/contacts/csv'
import { expect, test, type Page } from './fixtures'

const CONTACTS = 'https://content.test/content/contacts/contacts.csv'
const CHART = 'https://content.test/content/flows/pay-protection.mmd'
const NEWS = 'https://content.test/content/whats-new.md'

/** What's New with a notice at the top, as when it is pushed to main. */
const withNotice = (title: string) =>
  readFileSync('content/whats-new.md', 'utf8').replace(
    /\n## /,
    `\n## ${title}\n\nThe app may not load new content then. Tools work offline.\n\n## `,
  )

/** The sample contacts and one more, encoded like the real file. */
function contactsWith(name: string, phone = '+15550100999'): string {
  const list = readContacts(readFileSync('tests/data/contacts.csv', 'utf8'))
  const plain = [
    ...list,
    { name, group: 'Hotels', base: 'DFW', phone, email: '', website: '', notes: 'From GitHub.' },
  ]
  return writeContacts(mapSecrets(plain, encode))
}

const answer = (page: Page, url: string, body: string) =>
  page.route(url, (route) => route.fulfill({ body, contentType: 'text/plain' }))

test.describe('Content from GitHub', () => {
  test('Contacts shows a newer file, and keeps it for offline use', async ({ page }) => {
    await answer(page, CONTACTS, contactsWith('Hotel Desk (new)'))
    await page.goto('./#/contacts')
    await expect(page.locator('.name', { hasText: 'Hotel Desk (new)' })).toBeVisible()

    // Offline: the kept copy shows.
    await page.unroute(CONTACTS)
    await page.route(CONTACTS, (route) => route.abort())
    await page.reload()
    await expect(page.locator('.name', { hasText: 'Hotel Desk (new)' })).toBeVisible()
  })

  test('Contacts ignores a file that cannot be used', async ({ page }) => {
    await answer(page, CONTACTS, contactsWith('Bad Phone', '817 555 0100'))
    await page.goto('./#/contacts')
    await expect(page.locator('.name', { hasText: 'Crew Scheduling (sample)' })).toBeVisible()
    await page.waitForTimeout(500)
    await expect(page.locator('.name', { hasText: 'Bad Phone' })).toHaveCount(0)

    await page.unroute(CONTACTS)
    await answer(page, CONTACTS, 'not,a,contacts,file\n1,2,3,4')
    await page.reload()
    await page.waitForTimeout(500)
    await expect(page.locator('.name', { hasText: 'Crew Scheduling (sample)' })).toBeVisible()
  })

  test('Pay Protection shows a newer chart before the first answer', async ({ page }) => {
    const chart = readFileSync('content/flows/pay-protection.mmd', 'utf8').replace(
      'S{What happened to your trip?}',
      'S{What happened to your trip today?}',
    )
    await answer(page, CHART, chart)
    await page.goto('./#/pay')
    await expect(page.locator('#now-text')).toHaveText('What happened to your trip today?')
  })

  test('Pay Protection ignores a chart that cannot be read', async ({ page }) => {
    await answer(page, CHART, 'flowchart TD\n  this is not a chart -->')
    await page.goto('./#/pay')
    await page.waitForTimeout(500)
    await expect(page.locator('#now-text')).toHaveText('What happened to your trip?')
  })

  test("a notice pushed to What's New shows once, at launch", async ({ page }) => {
    await answer(page, NEWS, withNotice('App maintenance Monday 7–10am'))
    await page.goto('./')
    const dialog = page.getByRole('dialog', { name: "What's New" })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('App maintenance Monday 7–10am')
    await dialog.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // Not again: a later check finds no new entry. (A reload would not show this: the test
    // fixture marks What's New as seen on each load.)
    await page.clock.install()
    await page.clock.fastForward('11:00')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForTimeout(500)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // The notice is taken out: the older entry under it does not show again.
    await page.unroute(NEWS)
    await answer(page, NEWS, readFileSync('content/whats-new.md', 'utf8'))
    await page.clock.fastForward('11:00')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForTimeout(500)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('a notice shows when the app comes back to the front', async ({ page }) => {
    await page.goto('./')
    await page.waitForTimeout(300)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await page.unroute(NEWS).catch(() => {})
    await answer(page, NEWS, withNotice('Maintenance tonight'))
    // The next check is 10 minutes after the last one.
    await page.clock.install()
    await page.clock.fastForward('11:00')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.getByRole('dialog', { name: "What's New" })).toContainText(
      'Maintenance tonight',
    )
  })

  test("a notice that is not a What's New file is ignored", async ({ page }) => {
    await answer(page, NEWS, 'no entries here')
    await page.goto('./')
    await page.waitForTimeout(500)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
