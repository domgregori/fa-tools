/**
 * Contract bookmarks. A pin in the contract reader adds the place to Apps (src/lib/pins.ts) and
 * to the bookmarks. A place unpinned on Apps stays a bookmark; a bookmark removed is unpinned too.
 * A bookmark has the same shape as a pin, so it shows its text without loading the contract.
 */
import { readPins, shorten, type CbaPin } from './pins'
import { readJSON, writeJSON } from './storage'

export const BOOKMARKS_KEY = 'cba-bookmarks'

const isPlace = (b: unknown): b is CbaPin =>
  typeof b === 'object' && b !== null && typeof (b as CbaPin).addr === 'string'

/**
 * The bookmarks, oldest first. Before the first bookmark is saved, the places pinned to Apps are
 * the bookmarks, so the places pinned before bookmarks came are not lost.
 */
export function readBookmarks(): CbaPin[] {
  const saved = readJSON<unknown>(BOOKMARKS_KEY, null)
  if (saved === null) return readPins()
  return Array.isArray(saved) ? saved.filter(isPlace) : []
}

export function writeBookmarks(bookmarks: CbaPin[]): void {
  writeJSON(BOOKMARKS_KEY, bookmarks)
}

/** Saves the bookmarks as they are now, when they are not saved yet (see readBookmarks). */
export function keepBookmarks(): void {
  if (readJSON<unknown>(BOOKMARKS_KEY, null) === null) writeBookmarks(readPins())
}

export function isBookmarked(bookmarks: CbaPin[], addr: string): boolean {
  return bookmarks.some((b) => b.addr === addr)
}

/** Adds a place, when it is not a bookmark yet. */
export function addBookmark(bookmarks: CbaPin[], place: CbaPin, now = new Date()): CbaPin[] {
  if (isBookmarked(bookmarks, place.addr)) return bookmarks
  return [...bookmarks, { ...place, text: shorten(place.text), at: now.toISOString() }]
}

export function removeBookmark(bookmarks: CbaPin[], addr: string): CbaPin[] {
  return bookmarks.filter((b) => b.addr !== addr)
}
