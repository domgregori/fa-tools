import { entryToShow, parseNews, type NewsEntry } from './news'
import { readJSON, writeJSON } from './storage'
import newsText from '../../content/whats-new.md?raw'

/** Storage keys (with the fa-tools: prefix added by storage.ts). */
export const WELCOME_KEY = 'welcome-seen'
export const NEWS_KEY = 'news-seen'

export type Popup = { kind: 'welcome' } | { kind: 'news'; entry: NewsEntry } | null

export interface PopupState {
  welcomeSeen: boolean
  /** Key of the last What's New entry seen, or null. */
  newsSeen: string | null
  /** The app has data from before (favorites, answers, settings): not a first launch. */
  returning: boolean
}

/**
 * Which popup to show at launch, at most one:
 * - first launch: Welcome (the current What's New entry counts as seen with it);
 * - a user from before the Welcome existed: no Welcome, but the current What's New;
 * - after that: What's New when the top entry is new.
 */
export function pickPopup(entries: NewsEntry[], state: PopupState): Popup {
  if (!state.welcomeSeen && !state.returning) return { kind: 'welcome' }
  const entry = entryToShow(entries, state.newsSeen)
  return entry ? { kind: 'news', entry } : null
}

/** Record that the launch popup was shown, so it does not show again. */
export function markSeen(entries: NewsEntry[]): void {
  writeJSON(WELCOME_KEY, true)
  if (entries[0]) writeJSON(NEWS_KEY, entries[0].key)
}

export const newsEntries: NewsEntry[] = parseNews(newsText)

/** True when local storage holds any fa-tools data other than the popup flags. */
function hasEarlierData(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? ''
      if (!key.startsWith('fa-tools:')) continue
      const name = key.slice('fa-tools:'.length)
      if (name !== WELCOME_KEY && name !== NEWS_KEY) return true
    }
  } catch {
    // Storage blocked: treat as a first launch.
  }
  return false
}

export function launchPopup(): Popup {
  return pickPopup(newsEntries, {
    welcomeSeen: readJSON(WELCOME_KEY, false),
    newsSeen: readJSON<string | null>(NEWS_KEY, null),
    returning: hasEarlierData(),
  })
}
