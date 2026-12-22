/**
 * CS Quick Dial: the phone tree file (content/cs-dial/phone-tree.toml) and the numbers to dial.
 */
import { parse } from 'smol-toml'
import { decode } from '../../lib/cipher'
import { TREE_SALT } from './leaks'
import { loginKeys, loginReady, type CsLogin } from './login'

export interface Choice {
  /** The keys to press from the first menu, for example '#33'. */
  path: string
  name: string
  note: string
  /** 0 for a choice in the first menu. */
  depth: number
  /**
   * A value CS asks for (for example the fleet type), or null. A choice under a choice that
   * asks (#21 under #2) asks for it too.
   */
  ask: Ask | null
  /** How many keys of the path come before the value: 2 for #2 and for #21. */
  askAt: number
}

/** A value CS asks for after a menu choice: the app shows its options before the call. */
export interface Ask {
  /** For example 'Fleet type'. */
  title: string
  /** The start of what CS says when it asks, for example 'Please enter 3 char…', or ''. */
  prompt: string
  options: AskOption[]
}

export interface AskOption {
  /** For example 'A320'. */
  name: string
  /** The keys CS expects, for example '320'. */
  keys: string
}

export interface PhoneTree {
  /** The number as people say it (decoded from the file). */
  phone: string
  /** What the phone dials, + and digits (decoded from the file). */
  dial: string
  /** Sorted by keys; each choice comes after the menu it is in. */
  choices: Choice[]
}

export type TreeResult = { ok: true; tree: PhoneTree } | { ok: false; message: string }

const PATH = /^[0-9*#]{1,8}$/
const DIAL = /^\+\d{8,15}$/
/** Keypad order: 0 to 9, then *, then # (the Departments menu last, as on the sheet). */
const RANK = '0123456789*#'

function comparePaths(a: string, b: string): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = RANK.indexOf(a[i]) - RANK.indexOf(b[i])
    if (d !== 0) return d
  }
  return a.length - b.length
}

export function parseTree(text: string): TreeResult {
  let data: Record<string, unknown>
  try {
    data = parse(text) as Record<string, unknown>
  } catch (e) {
    return { ok: false, message: `The file is not TOML: ${(e as Error).message.split('\n')[0]}` }
  }
  const { menu } = data
  // phone and dial are encoded in the file, so the number is not plain text on GitHub.
  const open = (v: unknown) => (typeof v === 'string' ? decode(v, TREE_SALT) : v)
  let phone: unknown, dial: unknown
  try {
    phone = open(data.phone)
    dial = open(data.dial)
  } catch {
    return { ok: false, message: 'phone or dial cannot be decoded' }
  }
  if (typeof phone !== 'string' || !phone.trim()) return { ok: false, message: 'phone is missing' }
  if (typeof dial !== 'string' || !DIAL.test(dial))
    return {
      ok: false,
      message: 'dial must be + and digits (encode it with npm run cs-dial:encode)',
    }
  if (!menu || typeof menu !== 'object' || Array.isArray(menu))
    return { ok: false, message: '[menu] is missing' }
  const asks = parseAsks(data.ask)
  if (typeof asks === 'string') return { ok: false, message: asks }

  const choices: Choice[] = []
  for (const [path, value] of Object.entries(menu as Record<string, unknown>)) {
    if (!PATH.test(path))
      return { ok: false, message: `"${path}": keys can only be 0 to 9, * and #` }
    let name: unknown = value
    let note: unknown = ''
    let ask: unknown = undefined
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const table = value as { name?: unknown; note?: unknown; ask?: unknown }
      name = table.name
      note = table.note ?? ''
      ask = table.ask
    }
    if (ask !== undefined && (typeof ask !== 'string' || !asks.has(ask)))
      return {
        ok: false,
        message: `"${path}": ask = "${String(ask)}", but [ask.${String(ask)}] is missing`,
      }
    if (typeof name !== 'string' || !name.trim())
      return { ok: false, message: `"${path}" has no name` }
    if (typeof note !== 'string') return { ok: false, message: `"${path}": note must be text` }
    choices.push({
      path,
      name: name.trim(),
      note: note.trim(),
      depth: path.length - 1,
      ask: typeof ask === 'string' ? (asks.get(ask) ?? null) : null,
      askAt: path.length,
    })
  }
  const paths = new Set(choices.map((c) => c.path))
  // A choice under one that asks: the value comes after the keys of the one that asks.
  const asking = new Map(choices.filter((c) => c.ask).map((c) => [c.path, c]))
  for (const c of choices) {
    if (c.ask) continue
    for (let n = c.path.length - 1; n > 0; n--) {
      const up = asking.get(c.path.slice(0, n))
      if (up) {
        c.ask = up.ask
        c.askAt = n
        break
      }
    }
  }
  for (const c of choices) {
    const parent = c.path.slice(0, -1)
    if (parent && !paths.has(parent))
      return { ok: false, message: `"${c.path}" is under "${parent}", but "${parent}" is missing` }
  }
  if (choices.length === 0) return { ok: false, message: '[menu] has no choices' }
  choices.sort((a, b) => comparePaths(a.path, b.path))
  return { ok: true, tree: { phone: phone.trim(), dial, choices } }
}

/** The [ask.<id>] tables: each has a title and a list of options (name and keys). */
function parseAsks(value: unknown): Map<string, Ask> | string {
  const asks = new Map<string, Ask>()
  if (value === undefined) return asks
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '[ask] must be tables'
  for (const [id, table] of Object.entries(value as Record<string, unknown>)) {
    const t = (table ?? {}) as { title?: unknown; prompt?: unknown; options?: unknown }
    if (typeof t.title !== 'string' || !t.title.trim()) return `[ask.${id}] has no title`
    if (t.prompt !== undefined && typeof t.prompt !== 'string')
      return `[ask.${id}]: prompt must be text`
    if (!Array.isArray(t.options) || t.options.length === 0) return `[ask.${id}] has no options`
    const options: AskOption[] = []
    for (const o of t.options as { name?: unknown; keys?: unknown }[]) {
      if (typeof o?.name !== 'string' || !o.name.trim()) return `[ask.${id}]: an option has no name`
      if (typeof o.keys !== 'string' || !PATH.test(o.keys))
        return `[ask.${id}] "${o.name}": keys can only be 0 to 9, * and #`
      options.push({ name: o.name.trim(), keys: o.keys })
    }
    asks.set(id, { title: t.title.trim(), prompt: (t.prompt ?? '').trim(), options })
  }
  return asks
}

const tone = (keys: string) => keys.replace(/#/g, '%23').replace(/\*/g, '%2A')

/**
 * The tel: link. With the login: the number, a wait, the login, a wait, the menu keys. When CS
 * asks for a value (the fleet type), the keys stop at askAt: a wait, the answer, a wait, and the
 * rest of the keys. A wait (;) lets the phone send the next keys when you tap it. Without the
 * login: only the number. An empty path (Call CS) stops after the login.
 */
export function dialHref(
  dial: string,
  path: string,
  login: CsLogin | null,
  answer = '',
  askAt = path.length,
): string {
  if (!loginReady(login)) return 'tel:' + dial
  const parts = answer ? [path.slice(0, askAt), answer, path.slice(askAt)] : [path]
  return [`tel:${dial}`, loginKeys(login), ...parts.map(tone)].filter(Boolean).join(';')
}

/** "# → 3 → 3" */
export function keysText(path: string): string {
  return [...path].join(' → ')
}
