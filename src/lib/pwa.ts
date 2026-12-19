import { registerSW } from 'virtual:pwa-register'

export const updateSW = registerSW({
  onNeedRefresh() {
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
