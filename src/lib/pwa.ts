import { registerSW } from 'virtual:pwa-register'

let updatePending = false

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
    setInterval(
      () => {
        if (navigator.onLine) void registration.update()
      },
      60 * 60 * 1000,
    )
  },
})
