import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  INSTALL_DISMISSED_KEY,
  chooseHint,
  createInstallController,
  detectBrowser,
  dismissInstall,
  installSteps,
  isInstallDismissed,
  isStandalone,
  type BrowserId,
  type InstallHint,
} from './install'

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const MAC_DESKTOP_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
const IPHONE_CHROME_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1'
const IPHONE_FIREFOX_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15'
const IPHONE_EDGE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.0.2592.56 Mobile/15E148 Safari/605.1.15'
const IPHONE_DUCKDUCKGO_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/605.1.15 Ddg/7.95.1'
const IPHONE_FACEBOOK_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/466.0.0.42.109;FBBV/598641003;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/17.5]'
const IPHONE_INSTAGRAM_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.98 (iPhone15,2; iOS 17_5; en_US; en-US; scale=3.00; 1179x2556; 602094341)'
const IPHONE_GOOGLE_APP_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/330.0.6478.153 Mobile/15E148 Safari/604.1'
const IPHONE_WEBVIEW_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
const ANDROID_SAMSUNG_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
const ANDROID_FIREFOX_UA = 'Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0'
const ANDROID_EDGE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 EdgA/126.0.2592.56'
const ANDROID_OPERA_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 OPR/80.0.4364.41'
const ANDROID_FACEBOOK_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/466.0.0.42.109;]'
const ANDROID_WEBVIEW_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36'
const WINDOWS_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const LINUX_FIREFOX_UA = 'Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0'

function fakeWindow(
  matchesByQuery: Record<string, boolean>,
  standalone?: boolean,
): Parameters<typeof isStandalone>[0] {
  const navigator = standalone === undefined ? {} : ({ standalone } as { standalone?: boolean })
  const win = {
    matchMedia: (query: string) => ({ matches: matchesByQuery[query] ?? false }),
    navigator,
  }
  return win as unknown as Parameters<typeof isStandalone>[0]
}

class FakeTarget {
  listeners = new Map<string, Set<EventListener>>()
  addEventListener(type: string, listener: EventListener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }
  removeEventListener(type: string, listener: EventListener): void {
    this.listeners.get(type)?.delete(listener)
  }
  emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) listener(event)
  }
}

function fakePromptEvent(outcome: 'accepted' | 'dismissed' = 'accepted') {
  return {
    preventDefault: vi.fn(),
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isStandalone', () => {
  it('is true in standalone display mode', () => {
    expect(isStandalone(fakeWindow({ '(display-mode: standalone)': true }))).toBe(true)
  })

  it('is true in fullscreen display mode', () => {
    expect(isStandalone(fakeWindow({ '(display-mode: fullscreen)': true }))).toBe(true)
  })

  it('is true when navigator.standalone is true', () => {
    expect(isStandalone(fakeWindow({}, true))).toBe(true)
  })

  it('is false when navigator.standalone is false', () => {
    expect(isStandalone(fakeWindow({}, false))).toBe(false)
  })

  it('is false when navigator.standalone is missing', () => {
    expect(isStandalone(fakeWindow({}))).toBe(false)
  })
})

describe('detectBrowser', () => {
  const cases: Array<[string, string, number, BrowserId]> = [
    ['iPhone Safari', IPHONE_UA, 5, 'ios-safari'],
    ['iPadOS desktop-class Safari', MAC_DESKTOP_UA, 5, 'ios-safari'],
    ['real Mac Safari', MAC_DESKTOP_UA, 0, 'other'],
    ['iOS Chrome', IPHONE_CHROME_UA, 5, 'ios-chrome'],
    ['iOS Firefox', IPHONE_FIREFOX_UA, 5, 'ios-firefox'],
    ['iOS Edge', IPHONE_EDGE_UA, 5, 'ios-edge'],
    ['iOS DuckDuckGo', IPHONE_DUCKDUCKGO_UA, 5, 'ios-other'],
    ['iOS Facebook app', IPHONE_FACEBOOK_UA, 5, 'ios-inapp'],
    ['iOS Instagram', IPHONE_INSTAGRAM_UA, 5, 'ios-inapp'],
    ['iOS Google app', IPHONE_GOOGLE_APP_UA, 5, 'ios-inapp'],
    ['iOS web view without Safari', IPHONE_WEBVIEW_UA, 5, 'ios-inapp'],
    ['Android Chrome', ANDROID_UA, 5, 'android-chrome'],
    ['Android Samsung Internet', ANDROID_SAMSUNG_UA, 5, 'android-samsung'],
    ['Android Firefox', ANDROID_FIREFOX_UA, 5, 'android-firefox'],
    ['Android Edge', ANDROID_EDGE_UA, 5, 'android-edge'],
    ['Android Opera', ANDROID_OPERA_UA, 5, 'android-other'],
    ['Android Facebook', ANDROID_FACEBOOK_UA, 5, 'android-inapp'],
    ['Android WebView', ANDROID_WEBVIEW_UA, 5, 'android-inapp'],
    ['Windows Chrome', WINDOWS_UA, 0, 'other'],
    ['Linux Firefox', LINUX_FIREFOX_UA, 0, 'other'],
  ]

  it.each(cases)('%s', (_name, userAgent, maxTouchPoints, expected) => {
    expect(detectBrowser(userAgent, maxTouchPoints)).toBe(expected)
  })
})

describe('installSteps', () => {
  const stepBrowsers: BrowserId[] = [
    'ios-safari',
    'ios-chrome',
    'ios-firefox',
    'ios-edge',
    'ios-other',
    'ios-inapp',
    'android-chrome',
    'android-samsung',
    'android-firefox',
    'android-edge',
    'android-other',
    'android-inapp',
  ]

  it('returns no steps for other', () => {
    expect(installSteps('other')).toEqual([])
  })

  it.each(stepBrowsers)('%s returns exactly 2 steps', (browser) => {
    expect(installSteps(browser)).toHaveLength(2)
  })

  it.each(stepBrowsers)('%s has balanced bold markers', (browser) => {
    for (const step of installSteps(browser)) {
      const markers = step.text.split('**').length - 1
      expect(markers % 2, step.text).toBe(0)
    }
  })

  it('matches the ios-safari first step text', () => {
    expect(installSteps('ios-safari')[0]?.text).toBe(
      'Tap **Share** in the address bar. On newer iPhones it is in the **•••** menu.',
    )
  })

  it('matches the android-samsung first step text', () => {
    expect(installSteps('android-samsung')[0]?.text).toBe(
      'Open the **menu** (three lines at the bottom).',
    )
  })

  it.each(['ios-inapp', 'android-inapp'] as const)(
    '%s tells the user to open an external browser',
    (browser) => {
      expect(installSteps(browser)[0]?.glyph).toBe('openExternal')
    },
  )
})

describe('chooseHint', () => {
  const base = {
    standalone: false,
    dismissed: false,
    browser: 'other' as BrowserId,
    canPrompt: false,
  }

  const cases: Array<[string, Parameters<typeof chooseHint>[0], InstallHint]> = [
    [
      'standalone with prompt shows nothing',
      { ...base, standalone: true, canPrompt: true, browser: 'ios-safari' },
      null,
    ],
    [
      'dismissed beats everything',
      { ...base, dismissed: true, canPrompt: true, browser: 'ios-safari' },
      null,
    ],
    ['prompt on other browser', { ...base, canPrompt: true, browser: 'other' }, 'prompt'],
    ['prompt on ios browser', { ...base, canPrompt: true, browser: 'ios-safari' }, 'prompt'],
    [
      'prompt on android browser',
      { ...base, canPrompt: true, browser: 'android-chrome' },
      'prompt',
    ],
    ['ios browser without prompt', { ...base, browser: 'ios-safari' }, 'steps'],
    ['ios in-app without prompt', { ...base, browser: 'ios-inapp' }, 'steps'],
    ['android browser without prompt', { ...base, browser: 'android-chrome' }, 'steps'],
    ['android in-app without prompt', { ...base, browser: 'android-inapp' }, 'steps'],
    ['desktop without prompt says nothing', { ...base, browser: 'other' }, null],
  ]

  it.each(cases)('%s', (_name, state, expected) => {
    expect(chooseHint(state)).toBe(expected)
  })
})

describe('createInstallController', () => {
  it('captures beforeinstallprompt and prompts with its outcome', async () => {
    const win = new FakeTarget()
    const onChange = vi.fn()
    const controller = createInstallController(win, onChange)
    const event = fakePromptEvent('accepted')

    expect(controller.canPrompt()).toBe(false)
    win.emit('beforeinstallprompt', event as unknown as Event)
    expect(event.preventDefault).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledOnce()
    expect(controller.canPrompt()).toBe(true)

    const outcome = await controller.prompt()
    expect(event.prompt).toHaveBeenCalledOnce()
    expect(outcome).toBe('accepted')
    expect(controller.canPrompt()).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('returns dismissed when the user declines', async () => {
    const win = new FakeTarget()
    const controller = createInstallController(win, vi.fn())
    win.emit('beforeinstallprompt', fakePromptEvent('dismissed') as unknown as Event)
    expect(await controller.prompt()).toBe('dismissed')
  })

  it('returns unavailable with no captured event', async () => {
    const win = new FakeTarget()
    const controller = createInstallController(win, vi.fn())
    expect(await controller.prompt()).toBe('unavailable')
  })

  it('appinstalled marks installed and drops the prompt', () => {
    const win = new FakeTarget()
    const onChange = vi.fn()
    const controller = createInstallController(win, onChange)
    win.emit('beforeinstallprompt', fakePromptEvent() as unknown as Event)
    expect(controller.canPrompt()).toBe(true)
    expect(controller.installed()).toBe(false)

    win.emit('appinstalled', new Event('appinstalled'))
    expect(controller.installed()).toBe(true)
    expect(controller.canPrompt()).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('destroy removes both listeners', () => {
    const win = new FakeTarget()
    const controller = createInstallController(win, vi.fn())
    expect(win.listeners.get('beforeinstallprompt')?.size).toBe(1)
    expect(win.listeners.get('appinstalled')?.size).toBe(1)

    controller.destroy()
    expect(win.listeners.get('beforeinstallprompt')?.size).toBe(0)
    expect(win.listeners.get('appinstalled')?.size).toBe(0)
  })
})

describe('dismissInstall / isInstallDismissed', () => {
  function stubLocalStorage() {
    const store = new Map<string, string>()
    const localStorageStub = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
      clear: () => store.clear(),
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size
      },
    }
    vi.stubGlobal('localStorage', localStorageStub)
    return store
  }

  it('is false before dismissal', () => {
    stubLocalStorage()
    expect(isInstallDismissed()).toBe(false)
  })

  it('is true after dismissal', () => {
    const store = stubLocalStorage()
    dismissInstall()
    expect(store.has(`fa-tools:${INSTALL_DISMISSED_KEY}`)).toBe(true)
    expect(isInstallDismissed()).toBe(true)
  })

  it('survives a throwing localStorage via fallback', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    })
    expect(() => dismissInstall()).not.toThrow()
    expect(isInstallDismissed()).toBe(false)
  })
})
