import { readFileSync } from 'node:fs'
import { test as base } from '@playwright/test'
import { parseNews } from '../../src/lib/news'

export { expect, type Page } from '@playwright/test'

const news = parseNews(readFileSync(new URL('../../content/whats-new.md', import.meta.url), 'utf8'))
const topKey = news[0]?.key ?? null

/**
 * The normal test: the launch popups (Welcome, What's New) count as seen, so they do not
 * cover the page. The script runs before every page load, also after localStorage.clear().
 * tests/e2e/popups.spec.ts tests the popups with the plain Playwright test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((key) => {
      localStorage.setItem('fa-tools:welcome-seen', 'true')
      if (key) localStorage.setItem('fa-tools:news-seen', JSON.stringify(key))
    }, topKey)
    // The e2e build gets newer content from this address (src/lib/remote.ts). No answer by
    // default, as when the phone is offline; tests/e2e/remote.spec.ts gives its own answers.
    await page.route('https://content.test/**', (route) => route.abort())
    await use(page)
  },
})
