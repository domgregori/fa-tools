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
    setInterval(
      () => {
        if (navigator.onLine) void registration.update()
      },
      60 * 60 * 1000,
    )
  },
})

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
  try {
    await swRegistration.update()
  } catch {
    return navigator.onLine ? 'error' : 'offline'
  }
  return (await waitForWaiting(swRegistration, 15000)) ? 'available' : 'current'
}
