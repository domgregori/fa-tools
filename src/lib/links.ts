/** Outside links shown on the About page. */

/** Shown on About and in the Welcome popup. */
export const NOTICE =
  'FA Tools is not an official American Airlines or APFA tool. Check important answers with the contract, the Union, or Crew Scheduling.'

/** Ko-fi page for donations. */
export const DONATE_URL = 'https://ko-fi.com/dom_g'

/** Opens the mail app with a new message to report an issue. */
export const ISSUE_MAILTO =
  'mailto:dom.gregori+fatools@gmail.com?subject=' + encodeURIComponent('FA Tools Issue')

export type Platform = 'ios' | 'android' | 'other'

/** iPhone or iPad (also an iPad that says it is a Mac), Android, or something else. */
export function platformOf(userAgent: string, maxTouchPoints: number): Platform {
  if (/iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1))
    return 'ios'
  return /Android/.test(userAgent) ? 'android' : 'other'
}

/**
 * The address that opens a web page in the phone's own browser, from the installed app. The app
 * would otherwise open it in a browser view inside the app. Null: use the normal link.
 * - iPhone: "x-safari-https://…" opens Safari (iOS 17 and later; Apple does not document it).
 * - Android: an intent:// address opens the default browser; browser_fallback_url is the
 *   normal page when nothing can open the intent.
 */
export function outsideHref(url: string, platform: Platform, standalone: boolean): string | null {
  if (!standalone) return null
  const u = new URL(url)
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
  if (platform === 'ios') return `x-safari-${url}`
  if (platform === 'android') {
    const scheme = u.protocol.slice(0, -1)
    const fallback = encodeURIComponent(url)
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${scheme};S.browser_fallback_url=${fallback};end`
  }
  return null
}
