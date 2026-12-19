/** Small typed wrappers over localStorage. Data never leaves the device. */

const PREFIX = 'fa-tools:'

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage full or blocked (private mode): the app still works, it only forgets.
  }
}

/** The last answer a tool produced, shown on the home screen. */
export interface LastAnswer {
  appId: string
  /** Sentence before the value, for example "Door closed by". */
  label: string
  /** The answer itself, for example "17:35". */
  value: string
  /** Context line, for example "DFW time · same day". */
  note: string
  state: 'legal' | 'illegal' | 'info'
  /** ISO time the answer was made. */
  at: string
}

export const FAVORITES_KEY = 'favorites'
export const LAST_ANSWER_KEY = 'last-answer'
export const DEFAULT_FAVORITES: string[] = []

export type Appearance = 'system' | 'light' | 'dark'
export const APPEARANCE_KEY = 'appearance'

/** Apply the Settings choice; 'system' follows the device. */
export function applyAppearance(value: Appearance): void {
  if (value === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = value
}
