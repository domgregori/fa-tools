/**
 * Contract places pinned to Apps. A pin keeps the text it shows, so Apps does not load the
 * contract (the reader loads it only when it opens).
 */
import { readJSON, writeJSON } from './storage'

export interface CbaPin {
  /** The address the position pill showed, for example '11.D.1.a', or 'IT' for the timeline. */
  addr: string
  /** The section name, for example 'Hours of Service'. */
  title: string
  /** The start of the paragraph at that address, to show on the card. */
  text: string
  /** ISO time it was pinned. New cards on Apps go newest first. */
  at?: string
}

export const PINS_KEY = 'cba-pins'
/** Characters of paragraph text a pin keeps. The card shows about two lines of it. */
export const PIN_TEXT_MAX = 160

/** The address as the position pill shows it: 'CBA 11.D.1.a', or 'Timeline 3' for the timeline. */
export function pinLabel(addr: string): string {
  if (addr === 'IT') return 'Timeline'
  if (addr.startsWith('IT.')) return 'Timeline ' + addr.slice(3)
  return 'CBA ' + addr
}

export function readPins(): CbaPin[] {
  const pins = readJSON<CbaPin[]>(PINS_KEY, [])
  return Array.isArray(pins) ? pins.filter((p) => p && typeof p.addr === 'string') : []
}

export function writePins(pins: CbaPin[]): void {
  writeJSON(PINS_KEY, pins)
}

export function isPinned(pins: CbaPin[], addr: string): boolean {
  return pins.some((p) => p.addr === addr)
}

/** Pins a place or, when it is pinned, unpins it. */
export function togglePin(pins: CbaPin[], pin: CbaPin, now = new Date()): CbaPin[] {
  if (isPinned(pins, pin.addr)) return pins.filter((p) => p.addr !== pin.addr)
  return [...pins, { ...pin, text: shorten(pin.text), at: now.toISOString() }]
}

export function unpin(pins: CbaPin[], addr: string): CbaPin[] {
  return pins.filter((p) => p.addr !== addr)
}

/** One line of text, cut at a word near PIN_TEXT_MAX with "…". */
export function shorten(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= PIN_TEXT_MAX) return flat
  const cut = flat.slice(0, PIN_TEXT_MAX)
  const space = cut.lastIndexOf(' ')
  return (space > PIN_TEXT_MAX * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '') + '…'
}

const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
])

/**
 * Text in capitals (a heading paragraph, such as "INTERNATIONAL PAY") in Title Case:
 * "International Pay". Small words stay small, except the first. Other text stays as written.
 */
export function pinText(text: string): string {
  if (!/[A-Z]/.test(text) || /[a-z]/.test(text)) return text
  return text.toLowerCase().replace(/[a-z][a-z']*/g, (w: string, at: number, all: string) =>
    // A small word between spaces stays small; "(a)" is a label, not a word.
    at > 0 && all[at - 1] === ' ' && SMALL_WORDS.has(w) ? w : w[0].toUpperCase() + w.slice(1),
  )
}
