import { describe, expect, it } from 'vitest'
import { outsideHref, platformOf, DONATE_LINKS } from './links'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'

describe('links that open outside the installed app', () => {
  it('knows the platform', () => {
    expect(platformOf(IPHONE, 5)).toBe('ios')
    expect(platformOf(IPAD_AS_MAC, 5)).toBe('ios')
    expect(platformOf(IPAD_AS_MAC, 0)).toBe('other')
    expect(platformOf(ANDROID, 5)).toBe('android')
  })

  it('uses Safari on iPhone and an intent on Android, only in the installed app', () => {
    const url = 'https://ko-fi.com/dom_g'
    expect(outsideHref(url, 'ios', true)).toBe('x-safari-https://ko-fi.com/dom_g')
    expect(outsideHref(url, 'android', true)).toBe(
      'intent://ko-fi.com/dom_g#Intent;scheme=https;S.browser_fallback_url=https%3A%2F%2Fko-fi.com%2Fdom_g;end',
    )
    expect(outsideHref(url, 'other', true)).toBeNull()
    expect(outsideHref(url, 'ios', false)).toBeNull()
    expect(outsideHref('mailto:a@example.com', 'ios', true)).toBeNull()
  })
})

describe('DONATE_LINKS', () => {
  it('has the four ways to donate, each an https link with a logo', () => {
    expect(DONATE_LINKS.map((l) => l.name)).toEqual(['Venmo', 'PayPal', 'Cash App', 'Ko-fi'])
    for (const l of DONATE_LINKS) {
      expect(new URL(l.url).protocol, l.name).toBe('https:')
      expect(l.logo.length, l.name).toBeGreaterThan(50)
    }
  })
})
