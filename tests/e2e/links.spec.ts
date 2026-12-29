import { expect, test } from './fixtures'

test.describe('Links', () => {
  test('open from search; search reads the tags; open and copy a link', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // Links is a dev tool: it shows only in dev mode.
    await page.addInitScript(() => localStorage.setItem('fa-tools:dev-mode', 'true'))
    await page.goto('./')
    await page.getByRole('searchbox').fill('bookmarks')
    await page.getByRole('link', { name: /Links/ }).first().click()
    await expect(page).toHaveURL(/#\/links$/)

    const list = page.getByRole('list', { name: 'Links' })
    await expect(list.getByRole('listitem').first()).toBeVisible()
    const all = await list.getByRole('listitem').count()
    // "sabre" is a tag of APFA Codes only; the tags do not show.
    await page.getByRole('searchbox', { name: 'Search links' }).fill('sabre')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    const item = list.getByRole('listitem')
    await expect(item).toContainText('APFA Codes')
    await expect(item).not.toContainText('removal;')

    const open = item.getByRole('link', { name: 'Open APFA Codes (opens in a new tab)' })
    await expect(open).toHaveAttribute('href', 'https://www.apfa.org/codes/')
    await expect(open).toHaveAttribute('target', '_blank')
    await item.getByRole('button', { name: 'Copy the link to APFA Codes' }).click()
    await expect(page.getByRole('status')).toHaveText('Link copied')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'https://www.apfa.org/codes/',
    )

    // A link with two web pages: one labelled line for each.
    await page.getByRole('searchbox', { name: 'Search links' }).fill('example forms')
    const two = list.getByRole('listitem')
    await expect(two).toHaveCount(1)
    await expect(
      two.getByRole('link', { name: 'Open Example Forms: Guide (opens in a new tab)' }),
    ).toHaveAttribute('href', 'https://example.org/guide')
    await expect(two.getByRole('link', { name: /^Open Example Forms: Form/ })).toHaveAttribute(
      'href',
      'https://example.org/form',
    )
    await two.getByRole('button', { name: 'Copy the link to Example Forms: Form' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'https://example.org/form',
    )

    await page.getByRole('searchbox', { name: 'Search links' }).fill('nothing like this')
    await expect(page.getByText('No link matches “nothing like this”.')).toBeVisible()
    await page.getByRole('button', { name: 'Show all links' }).click()
    await expect(list.getByRole('listitem')).toHaveCount(all)
  })
})
