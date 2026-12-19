import { registerSW } from 'virtual:pwa-register'

let updatePending = false
let swRegistration: ServiceWorkerRegistration | undefined

/** True when a new version is installed and waits for a reload (the event may fire before the UI mounts). */
export function isUpdatePending(): boolean {
  return updatePending
}

export const updateSW = registerSW({
  onNeedRefresh() {
    updatePending = true
    window.dispatchEvent(new CustomEvent('pwa:need-refresh'))
  },
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('pwa:offline-ready'))
  },
  onRegisteredSW(swScriptUrl, registration) {
    void swScriptUrl
    if (!registration) return
    swRegistration = registration
    // Check every hour while the app is open, and when it comes back to the screen:
    // a phone keeps the app paused in the background, so a resume is not a new launch.
    setInterval(() => checkQuietly(registration, 0), HOUR)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkQuietly(registration, RESUME_GAP)
    })
  },
})

const HOUR = 60 * 60 * 1000
/** A resume checks only when the last check is at least this old. */
export const RESUME_GAP = 30 * 60 * 1000
let lastCheck = Date.now()

/** True when a background check is due: online, and the last check is at least `gap` ms old. */
export function checkDue(now: number, last: number, gap: number, online: boolean): boolean {
  return online && now - last >= gap
}

/** Background check with no message; errors are ignored (the next check tries again). */
function checkQuietly(registration: ServiceWorkerRegistration, gap: number): void {
  const now = Date.now()
  if (updatePending || !checkDue(now, lastCheck, gap, navigator.onLine)) return
  lastCheck = now
  registration.update().catch(() => {})
}

export type UpdateCheck = 'available' | 'current' | 'offline' | 'unsupported' | 'error'

/** Resolves when the registration has a waiting worker, or after `ms`. */
function waitForWaiting(registration: ServiceWorkerRegistration, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const done = () => resolve(Boolean(registration.waiting) || updatePending)
    const worker = registration.installing
    if (!worker) return done()
    const timer = setTimeout(done, ms)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' || worker.state === 'redundant') {
        clearTimeout(timer)
        done()
      }
    })
  })
}

/** Ask the server now for a new version (About › Check for Updates). */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (updatePending) {
    // Show the banner again, even if the user chose "Later" before.
    window.dispatchEvent(new CustomEvent('pwa:need-refresh'))
    return 'available'
  }
  if (!navigator.onLine) return 'offline'
  if (!swRegistration) return 'unsupported'
  lastCheck = Date.now()
  try {
    await swRegistration.update()
  } catch {
    return navigator.onLine ? 'error' : 'offline'
  }
  return (await waitForWaiting(swRegistration, 15000)) ? 'available' : 'current'
}
