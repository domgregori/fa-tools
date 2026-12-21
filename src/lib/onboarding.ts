import { entryToShow, parseNews, type NewsEntry } from './news'
import { cachedContent, fetchContent } from './remote'
import { readJSON, writeJSON } from './storage'
import newsText from '../../content/whats-new.md?raw'

/**
 * What's New is also a notice board: a new top entry pushed to main on GitHub shows to every
 * user once, with no app update (src/lib/remote.ts).
 */
export const NEWS_PATH = 'content/whats-new.md'

/** Storage keys (with the fa-tools: prefix added by storage.ts). */
export const WELCOME_KEY = 'welcome-seen'
export const NEWS_KEY = 'news-seen'
/** Every What's New entry the phone has had, so a removed notice does not bring back the one under it. */
export const NEWS_ALL_KEY = 'news-seen-all'
/** Enough for years of entries; the oldest go first. */
const NEWS_ALL_MAX = 200

export type Popup = { kind: 'welcome' } | { kind: 'news'; entry: NewsEntry } | null

export interface PopupState {
  welcomeSeen: boolean
  /** Key of the last What's New entry seen, or null. */
  newsSeen: string | null
  /** Keys of all the entries seen before. */
  newsSeenAll?: string[]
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
  const entry = entryToShow(entries, state.newsSeen, state.newsSeenAll)
  return entry ? { kind: 'news', entry } : null
}

/** Record that the launch popup was shown, so it does not show again. */
export function markSeen(entries: NewsEntry[]): void {
  writeJSON(WELCOME_KEY, true)
  if (entries[0]) writeJSON(NEWS_KEY, entries[0].key)
  const keys = entries.map((e) => e.key)
  const before = seenAll().filter((k) => !keys.includes(k))
  writeJSON(NEWS_ALL_KEY, [...before, ...keys].slice(-NEWS_ALL_MAX))
}

function seenAll(): string[] {
  const keys = readJSON<unknown>(NEWS_ALL_KEY, [])
  return Array.isArray(keys) ? keys.filter((k): k is string => typeof k === 'string') : []
}

/** The newest What's New the phone has: the downloaded file, else the one in the build. */
export function currentNews(): NewsEntry[] {
  return parseNews(cachedContent(NEWS_PATH, newsText))
}

/** Gets What's New from GitHub: the entries when the file changed, else null. */
export async function fetchNews(): Promise<NewsEntry[] | null> {
  const text = await fetchContent(NEWS_PATH, newsText, (t) => parseNews(t).length > 0)
  return text ? parseNews(text) : null
}

/** An entry that arrived while the app is open: only after the Welcome, and only once. */
export function newsToShow(entries: NewsEntry[]): NewsEntry | null {
  if (!readJSON(WELCOME_KEY, false)) return null
  return entryToShow(entries, readJSON<string | null>(NEWS_KEY, null), seenAll())
}

/** True when local storage holds any fa-tools data other than the popup flags. */
function hasEarlierData(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? ''
      if (!key.startsWith('fa-tools:')) continue
      const name = key.slice('fa-tools:'.length)
      if (name !== WELCOME_KEY && name !== NEWS_KEY && name !== NEWS_ALL_KEY) return true
    }
  } catch {
    // Storage blocked: treat as a first launch.
  }
  return false
}

export function launchPopup(entries: NewsEntry[]): Popup {
  return pickPopup(entries, {
    welcomeSeen: readJSON(WELCOME_KEY, false),
    newsSeen: readJSON<string | null>(NEWS_KEY, null),
    newsSeenAll: seenAll(),
    returning: hasEarlierData(),
  })
}
