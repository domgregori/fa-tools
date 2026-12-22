/**
 * The home base in Settings ("DFW"). RAP Calc chooses it in its base list, and Dutyday Calc fills
 * it in as the sign-in station. A small module, so Settings and the settings link do not load a tool.
 */
import { readJSON, writeJSON } from './storage'

export const HOME_BASE_KEY = 'home-base'

/** A 3-letter airport code in capitals, or '' for none. */
export function isHomeBase(v: unknown): v is string {
  return typeof v === 'string' && (v === '' || /^[A-Z]{3}$/.test(v))
}

/** The saved home base, or '' when there is none. */
export function readHomeBase(): string {
  const v = readJSON<unknown>(HOME_BASE_KEY, '')
  return isHomeBase(v) ? v : ''
}

export function writeHomeBase(value: string): void {
  writeJSON(HOME_BASE_KEY, isHomeBase(value) ? value : '')
}
