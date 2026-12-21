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

  const choices: Choice[] = []
  for (const [path, value] of Object.entries(menu as Record<string, unknown>)) {
    if (!PATH.test(path))
      return { ok: false, message: `"${path}": keys can only be 0 to 9, * and #` }
    let name: unknown = value
    let note: unknown = ''
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const table = value as { name?: unknown; note?: unknown }
      name = table.name
      note = table.note ?? ''
    }
    if (typeof name !== 'string' || !name.trim())
      return { ok: false, message: `"${path}" has no name` }
    if (typeof note !== 'string') return { ok: false, message: `"${path}": note must be text` }
    choices.push({ path, name: name.trim(), note: note.trim(), depth: path.length - 1 })
  }
  const paths = new Set(choices.map((c) => c.path))
  for (const c of choices) {
    const parent = c.path.slice(0, -1)
    if (parent && !paths.has(parent))
      return { ok: false, message: `"${c.path}" is under "${parent}", but "${parent}" is missing` }
  }
  if (choices.length === 0) return { ok: false, message: '[menu] has no choices' }
  choices.sort((a, b) => comparePaths(a.path, b.path))
  return { ok: true, tree: { phone: phone.trim(), dial, choices } }
}

/**
 * The tel: link. With the login: the number, a wait, the login, a wait, the menu keys. A wait
 * (;) lets the phone send the next keys when you tap it. Without the login: only the number.
 * An empty path (Call CS) stops after the login.
 */
export function dialHref(dial: string, path: string, login: CsLogin | null): string {
  if (!loginReady(login)) return 'tel:' + dial
  const keys = path.replace(/#/g, '%23').replace(/\*/g, '%2A')
  return `tel:${dial};${loginKeys(login)}` + (keys ? `;${keys}` : '')
}

/** "# → 3 → 3" */
export function keysText(path: string): string {
  return [...path].join(' → ')
}
