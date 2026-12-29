import { expect, test } from './fixtures'

test.describe('Tool menu on Apps', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('./')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
  })

  test('a right-click opens the menu; Add to Favorites and Remove from Favorites', async ({
    page,
  }) => {
    const icon = page.locator('li[data-app="links"] a')
    await icon.click({ button: 'right' })
    const menu = page.getByRole('dialog', { name: 'Links options' })
    await expect(menu).toBeVisible()
    await expect(page).not.toHaveURL(/#\/links/)

    await menu.getByRole('menuitem', { name: 'Add to Favorites' }).click()
    await expect(menu).toHaveCount(0)
    await expect(icon).toContainText(', favorite')

    await icon.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Remove from Favorites' }).click()
    await expect(icon).not.toContainText(', favorite')
  })

  test('a long press opens the menu and does not open the tool; Escape closes it', async ({
    page,
  }) => {
    const icon = page.locator('li[data-app="links"] a')
    const box = (await icon.boundingBox())!
    const at = { clientX: box.x + box.width / 2, clientY: box.y + 20 }
    await icon.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true, ...at })
    await page.waitForTimeout(700)
    const menu = page.getByRole('dialog', { name: 'Links options' })
    await expect(menu).toBeVisible()
    // The finger is still down: Android must not select the text under it (the tool name).
    await expect(menu.locator('.name')).toHaveCSS('user-select', 'none')
    await icon.dispatchEvent('pointerup', { pointerType: 'touch', isPrimary: true, ...at })
    await icon.dispatchEvent('click')
    await expect(page).not.toHaveURL(/#\/links/)

    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    // A short tap still opens the tool.
    await icon.click()
    await expect(page).toHaveURL(/#\/links$/)
  })

  test('a press that moves (a scroll) does not open the menu', async ({ page }) => {
    const icon = page.locator('li[data-app="links"] a')
    const box = (await icon.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + 20
    await icon.dispatchEvent('pointerdown', {
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y,
    })
    await icon.dispatchEvent('pointermove', {
      pointerType: 'touch',
      isPrimary: true,
      clientX: x,
      clientY: y + 30,
    })
    await page.waitForTimeout(700)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('Share Tool shows a QR code and the #/showapp link', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.locator('li[data-app="vacation"] a').click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Share Tool' }).click()
    const share = page.getByRole('dialog', { name: 'Share Vacation' })
    await expect(share).toBeVisible()
    await expect(share.getByRole('img', { name: 'QR code for the link to Vacation' })).toBeVisible()
    await expect(share).toContainText('/fa-tools/#/showapp/vacation')

    await share.getByRole('button', { name: 'Copy link' }).click()
    await expect(share.getByRole('status')).toHaveText('Link copied. Paste it in a message.')
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toMatch(/\/fa-tools\/#\/showapp\/vacation$/)

    await share.getByRole('button', { name: 'Done' }).click()
    await expect(share).toHaveCount(0)

    // The link opens Apps with the tool marked.
    await page.goto(copied)
    await expect(page.locator('li[data-app="vacation"] a')).toHaveClass(/spot/)
  })

  test('Share App cannot be a favorite: its menu has only Share Tool', async ({ page }) => {
    await page.locator('li[data-app="share"] a').click({ button: 'right' })
    const menu = page.getByRole('dialog', { name: 'Share App options' })
    await expect(menu.getByRole('menuitem')).toHaveCount(1)
    await expect(menu.getByRole('menuitem', { name: 'Share Tool' })).toBeVisible()
  })
})
