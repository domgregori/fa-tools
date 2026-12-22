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

/**
 * Deletes everything the app keeps on this phone: settings, favorites, answers, pins and logins
 * (each key with the app's prefix). Other sites' data and the offline files stay.
 */
export function clearAllData(): void {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    for (const key of keys) localStorage.removeItem(key)
  } catch {
    // Storage blocked: there is nothing to delete.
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
  /** Swiped away on Apps. A new answer from the same tool shows again. */
  hidden?: boolean
  /** Small cards inside the card, for example one per break: "Break 1", "22:00", "00:08". */
  items?: Array<{ label: string; value: string; detail?: string }>
  /** A countdown on the card: ISO times of the event (for example on board) and its end (departure). */
  countdown?: {
    to: string
    end: string
    /** The labels before `to` and before `end`. Missing: "Boarding in" and "Departs in". */
    labels?: [string, string]
  }
}

/** Each tool's newest answer, by tool id. */
export const ANSWERS_KEY = 'answers'

/** All saved answers. Moves an answer from the old single-answer key once. */
export function readAnswers(): Record<string, LastAnswer> {
  const answers = readJSON<Record<string, LastAnswer> | null>(ANSWERS_KEY, null)
  if (answers) return answers
  const legacy = readJSON<LastAnswer | null>(LAST_ANSWER_KEY, null)
  const migrated = legacy ? { [legacy.appId]: legacy } : {}
  if (legacy) writeJSON(ANSWERS_KEY, migrated)
  return migrated
}

/** Save a tool's new answer; it shows on Apps again even if the last one was hidden. */
export function saveAnswer(answer: LastAnswer): void {
  writeJSON(ANSWERS_KEY, { ...readAnswers(), [answer.appId]: { ...answer, hidden: false } })
}

/** Hide a tool's answer card on Apps until the tool makes a new answer. */
export function hideAnswer(appId: string): void {
  const answers = readAnswers()
  const answer = answers[appId]
  if (answer) writeJSON(ANSWERS_KEY, { ...answers, [appId]: { ...answer, hidden: true } })
}

/** The answer cards to show on Apps, newest first. */
export function visibleAnswers(answers: Record<string, LastAnswer>): LastAnswer[] {
  return Object.values(answers)
    .filter((a) => !a.hidden)
    .sort((a, b) => b.at.localeCompare(a.at))
}

export const FAVORITES_KEY = 'favorites'
/** Old key (one answer for the whole app); read once by readAnswers to move the data. */
export const LAST_ANSWER_KEY = 'last-answer'
export const DEFAULT_FAVORITES: string[] = []

export type TextSize = 'default' | 'large' | 'larger' | 'largest'
export const TEXT_SIZES: TextSize[] = ['default', 'large', 'larger', 'largest']
export const TEXT_SIZE_KEY = 'text-size'

/** Apply the Settings text size (see the data-text-size rules in app.css). */
export function applyTextSize(value: TextSize): void {
  if (value === 'default' || !TEXT_SIZES.includes(value))
    delete document.documentElement.dataset.textSize
  else document.documentElement.dataset.textSize = value
}

export type Appearance = 'system' | 'light' | 'dark'
export const APPEARANCE_KEY = 'appearance'

/** Apply the Settings choice; 'system' follows the device. */
export function applyAppearance(value: Appearance): void {
  if (value === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = value
}
