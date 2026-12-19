import type { GlyphName } from '../shell/glyphs'
import { readJSON, writeJSON } from './storage'

/** Browser family used to pick the install steps. */
export type BrowserId =
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-firefox'
  | 'ios-edge'
  | 'ios-other'
  | 'ios-inapp'
  | 'android-chrome'
  | 'android-samsung'
  | 'android-firefox'
  | 'android-edge'
  | 'android-other'
  | 'android-inapp'
  | 'other'

/** Which install help to show, or null for nothing. */
export type InstallHint = 'prompt' | 'steps' | null

/** In-app browsers that cannot install the app themselves. */
export const IN_APP_PATTERN =
  /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|Line\/|MicroMessenger|GSA\/|Twitter|TikTok|musical_ly|Pinterest/

/** One install step: a glyph and a sentence; **text** marks the words to show in bold. */
export interface InstallStep {
  glyph: GlyphName
  text: string
}

/** Storage key remembering that the user dismissed the install hint. */
export const INSTALL_DISMISSED_KEY = 'install-dismissed'

/** The non-standard event Chromium fires before it can show its install dialog. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

/** True when the page already runs as an installed app. */
export function isStandalone(win: Pick<Window, 'matchMedia' | 'navigator'>): boolean {
  return (
    win.matchMedia('(display-mode: standalone)').matches ||
    win.matchMedia('(display-mode: fullscreen)').matches ||
    (win.navigator as { standalone?: boolean }).standalone === true
  )
}

/** Classify the browser from the user agent and touch support. */
export function detectBrowser(userAgent: string, maxTouchPoints: number): BrowserId {
  const isIos =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
  if (isIos) {
    if (IN_APP_PATTERN.test(userAgent)) return 'ios-inapp'
    if (/CriOS\//.test(userAgent)) return 'ios-chrome'
    if (/FxiOS\//.test(userAgent)) return 'ios-firefox'
    if (/EdgiOS\//.test(userAgent)) return 'ios-edge'
    if (/OPiOS|OPT\/|DuckDuckGo|Ddg\//.test(userAgent)) return 'ios-other'
    if (!userAgent.includes('Safari/')) return 'ios-inapp'
    return 'ios-safari'
  }
  if (/Android/.test(userAgent)) {
    if (IN_APP_PATTERN.test(userAgent) || /; wv\)/.test(userAgent)) return 'android-inapp'
    if (/SamsungBrowser\//.test(userAgent)) return 'android-samsung'
    if (/Firefox\//.test(userAgent)) return 'android-firefox'
    if (/EdgA\//.test(userAgent)) return 'android-edge'
    if (/OPR\/|Opera/.test(userAgent)) return 'android-other'
    if (/Chrome\//.test(userAgent)) return 'android-chrome'
    return 'android-other'
  }
  return 'other'
}

/** Install steps for the detected browser; empty when there is nothing to show. */
export function installSteps(browser: BrowserId): InstallStep[] {
  switch (browser) {
    case 'ios-safari':
      return [
        {
          glyph: 'share',
          text: 'Tap **Share** in the address bar. On newer iPhones it is in the **•••** menu.',
        },
        {
          glyph: 'addSquare',
          text: 'Scroll down, tap **Add to Home Screen**, then **Add**.',
        },
      ]
    case 'ios-chrome':
      return [
        { glyph: 'share', text: 'Tap **Share** in the address bar.' },
        { glyph: 'addSquare', text: 'Tap **Add to Home Screen**, then **Add**.' },
      ]
    case 'ios-edge':
      return [
        { glyph: 'moreHorizontal', text: 'Tap the **•••** menu, then **Share**.' },
        { glyph: 'addSquare', text: 'Tap **Add to Home Screen**, then **Add**.' },
      ]
    case 'ios-firefox':
      return [
        { glyph: 'menu', text: 'Tap the **menu** button, then **Share**.' },
        { glyph: 'addSquare', text: 'Tap **Add to Home Screen**, then **Add**.' },
      ]
    case 'ios-other':
      return [
        { glyph: 'share', text: 'Tap **Share** in your browser.' },
        { glyph: 'addSquare', text: 'Tap **Add to Home Screen**, then **Add**.' },
      ]
    case 'ios-inapp':
      return [
        {
          glyph: 'openExternal',
          text: 'This app cannot install it. Open its **menu** and choose **Open in Safari** or **Open in browser**.',
        },
        { glyph: 'addSquare', text: 'The install steps show there.' },
      ]
    case 'android-chrome':
      return [
        { glyph: 'moreVertical', text: 'Open the **menu** (three dots at the top).' },
        { glyph: 'addSquare', text: 'Tap **Add to Home screen** or **Install app**.' },
      ]
    case 'android-samsung':
      return [
        { glyph: 'menu', text: 'Open the **menu** (three lines at the bottom).' },
        { glyph: 'addSquare', text: 'Tap **Add page to**, then **Home screen**.' },
      ]
    case 'android-firefox':
      return [
        { glyph: 'moreVertical', text: 'Open the **menu** (three dots).' },
        { glyph: 'addSquare', text: 'Tap **Add app to Home screen** or **Add to Home screen**.' },
      ]
    case 'android-edge':
      return [
        { glyph: 'moreHorizontal', text: 'Open the **menu** (three dots at the bottom).' },
        { glyph: 'addSquare', text: 'Tap **Add to phone** or **Add to Home screen**.' },
      ]
    case 'android-other':
      return [
        { glyph: 'moreVertical', text: 'Open your browser **menu**.' },
        { glyph: 'addSquare', text: 'Tap **Install app** or **Add to Home screen**.' },
      ]
    case 'android-inapp':
      return [
        {
          glyph: 'openExternal',
          text: 'This app cannot install it. Open its **menu** and choose **Open in browser** or **Open in Chrome**.',
        },
        { glyph: 'addSquare', text: 'The install steps show there.' },
      ]
    case 'other':
      return []
  }
}

/** Pick the install hint for the current state, or null to stay quiet. */
export function chooseHint(s: {
  standalone: boolean
  dismissed: boolean
  browser: BrowserId
  canPrompt: boolean
}): InstallHint {
  if (s.standalone || s.dismissed) return null
  if (s.canPrompt) return 'prompt'
  if (s.browser !== 'other') return 'steps'
  return null
}

/** Watch install events on `win` and expose the captured prompt. */
export function createInstallController(
  win: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  onChange: () => void,
): {
  canPrompt(): boolean
  prompt(): Promise<'accepted' | 'dismissed' | 'unavailable'>
  installed(): boolean
  destroy(): void
} {
  let deferred: BeforeInstallPromptEvent | null = null
  let isInstalled = false

  const onBeforeInstallPrompt = (event: Event): void => {
    const promptEvent = event as BeforeInstallPromptEvent
    promptEvent.preventDefault()
    deferred = promptEvent
    onChange()
  }

  const onAppInstalled = (): void => {
    deferred = null
    isInstalled = true
    onChange()
  }

  win.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  win.addEventListener('appinstalled', onAppInstalled)

  return {
    canPrompt: () => deferred !== null,
    async prompt() {
      const event = deferred
      if (!event) return 'unavailable'
      deferred = null
      await event.prompt()
      const { outcome } = await event.userChoice
      onChange()
      return outcome
    },
    installed: () => isInstalled,
    destroy() {
      win.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      win.removeEventListener('appinstalled', onAppInstalled)
    },
  }
}

/** Remember that the user dismissed the install hint. */
export function dismissInstall(): void {
  writeJSON(INSTALL_DISMISSED_KEY, true)
}

/** True when the user previously dismissed the install hint. */
export function isInstallDismissed(): boolean {
  return readJSON(INSTALL_DISMISSED_KEY, false)
}
