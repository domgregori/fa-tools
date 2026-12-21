/**
 * Content that can change without an app update: Contacts and the flow charts (.mmd).
 *
 * The app has a copy of each file from the build. When a tool opens, it shows the newest copy it
 * has at once (also offline). Then, when the phone is online, it gets the file from the main
 * branch on GitHub. If that file can be read, the tool shows it and keeps it for the next time.
 * A push to main shows on phones in about 5 minutes (the GitHub cache), with no new build.
 *
 * A file that cannot be read is ignored: the tool keeps what it has. So an older app keeps
 * working when a later change to the file format needs a newer app.
 */
import { readJSON, writeJSON } from './storage'

/** Downloaded files, by path. Not in the settings link: the new phone downloads them again. */
export const CONTENT_CACHE_KEY = 'content-cache'

interface Cached {
  text: string
  /** A hash of the copy in the build when this was saved. */
  built: string
}

/** A short hash, to know if the copy in the build changed after an app update. */
export function hash(text: string): string {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + '.' + text.length.toString(36)
}

const readCache = () => readJSON<Record<string, Cached>>(CONTENT_CACHE_KEY, {})

/**
 * The text to show now: the downloaded copy, or the copy in the build. After an app update the
 * build has a newer copy, so a download from before the update is not used.
 */
export function cachedContent(path: string, built: string): string {
  const saved = readCache()[path]
  return saved && saved.built === hash(built) && typeof saved.text === 'string' ? saved.text : built
}

/**
 * Gets the file from GitHub. Returns the new text when it can be read and is not the text in
 * use now, else null (offline, not found, cannot be read, or no change).
 */
export async function fetchContent(
  path: string,
  built: string,
  check: (text: string) => boolean,
  base: string = __CONTENT_URL__,
  get: typeof fetch = (...args) => fetch(...args),
): Promise<string | null> {
  if (!base) return null
  const now = cachedContent(path, built)
  let text: string
  try {
    const res = await get(base + path, { cache: 'no-cache' })
    if (!res.ok) return null
    text = await res.text()
  } catch {
    return null
  }
  // A file that is too large or cannot be read is not used and not kept.
  if (text.length > 2_000_000) return null
  try {
    if (!check(text)) return null
  } catch {
    return null
  }
  const cache = readCache()
  if (text === built) delete cache[path]
  else cache[path] = { text, built: hash(built) }
  writeJSON(CONTENT_CACHE_KEY, cache)
  return text === now ? null : text
}
