/**
 * Dev mode: tools that are not ready for everyone (registry `dev: true`) show only here. It is
 * not shown or named anywhere in the app: tap the version in About 6 times to turn it on or off.
 * Kept on this device only (not in a settings link).
 */
import { readJSON, writeJSON } from './storage'

export const DEV_MODE_KEY = 'dev-mode'

export const devMode = $state({ on: readJSON<boolean>(DEV_MODE_KEY, false) === true })

export function setDevMode(on: boolean): void {
  devMode.on = on
  writeJSON(DEV_MODE_KEY, on)
}

/** Taps on the version: 6 in a row, each within 1.5 s of the last, turn dev mode on or off. */
export const DEV_TAPS = 6
const GAP = 1500
let taps = 0
let last = 0

/** Returns the new state when this tap turned dev mode on or off, else null. */
export function versionTap(now = Date.now()): boolean | null {
  taps = now - last <= GAP ? taps + 1 : 1
  last = now
  if (taps < DEV_TAPS) return null
  taps = 0
  setDevMode(!devMode.on)
  return devMode.on
}
