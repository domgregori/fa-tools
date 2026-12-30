/**
 * Move settings to a new phone with a link: #/import/<code>.
 *
 * The code is the settings as JSON, compressed (deflate) and written as base64url, with a
 * version in front: "1.<data>". It is after "#", so the browser does not send it to the server.
 * Only the keys in SETTINGS go in, and each value is checked when it comes back, so a broken or
 * changed link cannot put bad data into the app. Old answer cards and the "already seen" flags
 * stay on the old phone.
 *
 * RULE: each storage key goes in SETTINGS (moved, with a check of its value) or in NOT_MOVED
 * (with the reason). When a tool saves something new, add its key here. A test reads the source
 * for every `…_KEY = '…'` and fails when a key is in neither list.
 */
import { isGraduationDate, isLeaveMonths } from '../apps/payrate/graduation'
import { decodeLogin } from '../apps/csdial/login'
import { isHomeBase } from './home-base'
import type { CbaPin } from './pins'
import { readJSON, writeJSON } from './storage'

type Check = (value: unknown) => boolean

const isString = (v: unknown): v is string => typeof v === 'string'
const isStringList = (v: unknown) => Array.isArray(v) && v.length <= 200 && v.every(isString)
const isPlain = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
/** A tool's saved values: a flat object of short strings, numbers, true/false and nulls. */
const isToolValues: Check = (v) =>
  isPlain(v) &&
  Object.values(v).every(
    (x) =>
      x === null ||
      typeof x === 'boolean' ||
      (typeof x === 'number' && Number.isFinite(x)) ||
      (isString(x) && x.length <= 200),
  )
/** A contract place, for example '11.D.1.a', 'L3.B' or 'IT.3' (the timeline). */
const isPlace = (v: unknown): v is string =>
  isString(v) && v.length <= 40 && /^(?:IT|L?\d+)(?:\.[A-Za-z0-9]+)*$/.test(v)
/** Links made before places only kept the whole pin. They still import. */
const placeOf = (v: unknown): unknown => (isPlain(v) ? v.addr : v)
/** Keys whose values are contract places: only the addresses move (see pinsFromPlaces). */
const PLACE_KEYS = new Set(['cba-pins', 'cba-bookmarks'])

/** The storage keys that go into a settings link, with the check for each value. */
export const SETTINGS: Record<string, Check> = {
  favorites: isStringList,
  appearance: (v) => v === 'system' || v === 'light' || v === 'dark',
  'text-size': (v) => v === 'default' || v === 'large' || v === 'larger' || v === 'largest',
  // Only the places: Import gets each title and text from the contract (pinsFromPlaces).
  'cba-pins': (v) => Array.isArray(v) && v.length <= 200 && v.map(placeOf).every(isPlace),
  // The contract bookmarks (src/lib/bookmarks.ts), the same way: only the places.
  'cba-bookmarks': (v) => Array.isArray(v) && v.length <= 200 && v.map(placeOf).every(isPlace),
  'card-order': isStringList,
  'dutyday-input': isToolValues,
  'breaks-input': isToolValues,
  'pay-rate-input': isToolValues,
  // The graduation date for Pay Rate (src/apps/payrate/graduation.ts).
  'graduation-date': (v) => isGraduationDate(v),
  // The unpaid leave months that move it later (only the total, not the leaves).
  'unpaid-leave-months': (v) => isLeaveMonths(v),
  // The home base, for RAP Calc and Dutyday Calc (src/lib/home-base.ts).
  'home-base': (v) => isHomeBase(v),
  'contacts-pins': isStringList,
  // The CS Quick Dial login, encoded (src/apps/csdial/login.ts).
  'cs-login': (v) => decodeLogin(v) !== null,
  'cs-dial-pins': (v) => isStringList(v) && (v as string[]).every((p) => /^[0-9*#]{1,8}$/.test(p)),
}

/** Storage keys that stay on the old phone, and why. */
export const NOT_MOVED: Record<string, string> = {
  answers: 'old results from the tools',
  'last-answer': 'old results (the key from before answers)',
  'welcome-seen': 'the new phone shows the Welcome once',
  'news-seen': "the new phone shows What's New once",
  'news-seen-all': "the What's New entries seen on this phone",
  'install-dismissed': 'the install help shows again on the new phone',
  'content-cache': 'the new phone downloads the newest contacts and charts again',
  'cba-letters-open': 'a small display state of the contract list',
  'contacts-base': 'the base chosen in Contacts: the FA chooses it again on the new phone',
  'boarding-input': 'the last flight in Boarding Calc: each flight is entered new',
  'rap-input': 'the last RAP in RAP Calc: each day is entered new',
  'dev-mode': 'a hidden switch for tools in testing: each phone turns it on by itself',
  'home-tools-open': 'a small display state: all tools open on Apps, or one row',
  'unpaid-leaves':
    'the leaves in the Unpaid leave months calculator: dates of leaves are personal, so only the total moves',
  schedule:
    'the last schedule pasted in Schedule: a schedule of this month, pasted again on the new phone',
  'hi1-text':
    'the last HI1 or HSS in HI1 Reader: a schedule of this month, pasted again on the new phone',
}

export type Settings = Record<string, unknown>

const VERSION = '1'
const IMPORT_ROUTE = 'import/'

/** Keeps only the known keys with good values. */
export function cleanSettings(data: unknown): Settings {
  const out: Settings = {}
  if (!isPlain(data)) return out
  for (const [key, check] of Object.entries(SETTINGS)) {
    if (!(key in data) || !check(data[key])) continue
    out[key] = PLACE_KEYS.has(key) ? (data[key] as unknown[]).map(placeOf) : data[key]
  }
  return out
}

/** Title and text for a place; null when the contract does not have it. */
export type PlaceLookup = (addr: string) => { title: string; text: string } | null

/**
 * Pins again from their places, in the same order. Each gets a time a second apart, so the
 * newest is still last (cards that are not in the card order go newest first).
 */
export function pinsFromPlaces(places: string[], lookup: PlaceLookup, now = new Date()): CbaPin[] {
  const pins: CbaPin[] = []
  for (const addr of new Set(places)) {
    const place = lookup(addr)
    if (place) pins.push({ addr, ...place })
  }
  const end = now.getTime()
  return pins.map((p, i) => ({
    ...p,
    at: new Date(end - (pins.length - 1 - i) * 1000).toISOString(),
  }))
}

/** The settings this phone has now. */
export function readSettings(): Settings {
  const data: Settings = {}
  for (const key of Object.keys(SETTINGS)) {
    const value = readJSON<unknown>(key, undefined)
    if (value !== undefined) data[key] = value
  }
  return cleanSettings(data)
}

/**
 * Writes imported settings. Keys that are not in the import keep their values. Contract pins and bookmarks
 * are made again from their places with lookup.
 */
export function writeSettings(data: Settings, lookup: PlaceLookup): void {
  for (const [key, value] of Object.entries(cleanSettings(data))) {
    writeJSON(key, PLACE_KEYS.has(key) ? pinsFromPlaces(value as string[], lookup) : value)
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const bin = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

/** Settings → "1.<compressed base64url>". */
export async function encodeSettings(data: Settings): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(cleanSettings(data)))
  return `${VERSION}.${toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))}`
}

/** "1.<…>" → settings, or null when the code is broken or from an unknown version. */
export async function decodeSettings(code: string): Promise<Settings | null> {
  const [version, body] = code.split('.', 2)
  if (version !== VERSION || !body || !/^[A-Za-z0-9_-]+$/.test(body)) return null
  try {
    const bytes = await pipe(fromBase64Url(body), new DecompressionStream('deflate-raw'))
    const data = cleanSettings(JSON.parse(new TextDecoder().decode(bytes)))
    return Object.keys(data).length > 0 ? data : null
  } catch {
    return null
  }
}

/** The link that imports a code, for example https://…/fa-tools/#/import/1.abc. */
export function importLink(appUrl: string, code: string): string {
  return `${appUrl}#/${IMPORT_ROUTE}${code}`
}

/** The code in a route ('import/1.abc'), or null. */
export function codeFromRoute(route: string): string | null {
  return route.startsWith(IMPORT_ROUTE) ? route.slice(IMPORT_ROUTE.length) : null
}

/**
 * Pasted text with only the link in it: "My settings: https://…" gives "https://…". Text
 * with no link stays as it is.
 */
export function linkFromText(text: string): string {
  return /https?:\/\/\S+/.exec(text)?.[0] ?? text
}

/** The code in pasted text: a whole settings link, or the code alone. Null when there is none. */
export function codeFromText(text: string): string | null {
  const t = text.trim()
  const inLink = /#\/import\/(\d+\.[A-Za-z0-9_-]+)/.exec(t)
  if (inLink) return inLink[1]
  return /^\d+\.[A-Za-z0-9_-]+$/.test(t) ? t : null
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** What an import changes, one line for each item, for the confirm screen. */
export function describeSettings(data: Settings): string[] {
  const lines: string[] = []
  const favorites = data.favorites as string[] | undefined
  if (favorites) lines.push(plural(favorites.length, 'favorite tool', 'favorite tools'))
  const pins = data['cba-pins'] as unknown[] | undefined
  if (pins) lines.push(plural(pins.length, 'pinned contract place', 'pinned contract places'))
  const bookmarks = data['cba-bookmarks'] as unknown[] | undefined
  if (bookmarks) lines.push(plural(bookmarks.length, 'contract bookmark', 'contract bookmarks'))
  if (data['card-order']) lines.push('The order of the cards on Apps')
  const contactPins = data['contacts-pins'] as unknown[] | undefined
  if (contactPins) lines.push(plural(contactPins.length, 'pinned contact', 'pinned contacts'))
  const appearance = data.appearance as string | undefined
  if (appearance) {
    const name = { system: 'Match phone', light: 'Light', dark: 'Dark' }[appearance]
    lines.push(`Appearance: ${name}`)
  }
  const size = data['text-size'] as string | undefined
  if (size) lines.push(`Text size: ${size[0].toUpperCase()}${size.slice(1)}`)
  if (isGraduationDate(data['graduation-date']))
    lines.push(`Start date: ${data['graduation-date']}`)
  if (isLeaveMonths(data['unpaid-leave-months']) && data['unpaid-leave-months'] > 0)
    lines.push(`Unpaid leave months: ${data['unpaid-leave-months']}`)
  const cs = decodeLogin(data['cs-login'])
  if (cs?.employee) lines.push(`CS Quick Dial login (employee ${cs.employee})`)
  const dialPins = data['cs-dial-pins'] as unknown[] | undefined
  if (dialPins) lines.push(plural(dialPins.length, 'pinned quick dial', 'pinned quick dials'))
  const tools = [
    data['dutyday-input'] && 'Dutyday Calc',
    data['breaks-input'] && 'Breaks Calc',
    data['pay-rate-input'] && 'Pay Rate',
  ].filter(Boolean)
  if (tools.length) lines.push(`Your values in ${tools.join(' and ')}`)
  return lines
}
