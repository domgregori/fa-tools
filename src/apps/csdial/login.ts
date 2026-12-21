/**
 * The CS Quick Dial login: the employee number and the first 4 characters of the DECS/FOS
 * password, entered after the call connects. Kept apart from tree.ts, so Settings and the
 * settings link do not load the TOML reader.
 *
 * The phone keeps the login encoded (src/lib/cipher.ts), also in the settings link, so it is not
 * plain text in storage or in a decoded link. This hides it from a quick look; it is not
 * security: the key is in the app.
 */
import { decode, encode, isEncoded } from '../../lib/cipher'
import { readJSON, writeJSON } from '../../lib/storage'

export interface CsLogin {
  /** Employee number, digits. */
  employee: string
  /** The first 4 characters of the DECS/FOS password, as typed (letters or digits). */
  password: string
}

export const CS_LOGIN_KEY = 'cs-login'
export const EMPLOYEE = /^\d{3,10}$/
export const PASSWORD = /^[A-Za-z0-9]{4}$/
const SALT = 'cs-login'

export function loginReady(login: CsLogin | null): login is CsLogin {
  return !!login && EMPLOYEE.test(login.employee) && PASSWORD.test(login.password)
}

/** Letters dial as the keypad numbers under them. */
const KEYPAD: Record<string, string> = {}
for (const [digit, letters] of Object.entries({
  2: 'ABC',
  3: 'DEF',
  4: 'GHI',
  5: 'JKL',
  6: 'MNO',
  7: 'PQRS',
  8: 'TUV',
  9: 'WXYZ',
}))
  for (const l of letters) KEYPAD[l] = digit

export function keypadDigits(text: string): string {
  return [...text.toUpperCase()].map((c) => KEYPAD[c] ?? (/\d/.test(c) ? c : '')).join('')
}

/** The keys sent after the call connects: the 4 password characters, then the employee number. */
export function loginKeys(login: CsLogin): string {
  return keypadDigits(login.password) + login.employee
}

export function encodeLogin(login: CsLogin): string {
  return encode(`${login.employee}:${login.password}`, SALT)
}

/** The login from its encoded text; null when the value is not one. */
export function decodeLogin(value: unknown): CsLogin | null {
  if (typeof value !== 'string' || !isEncoded(value)) return null
  let text: string
  try {
    text = decode(value, SALT)
  } catch {
    return null
  }
  const [employee = '', password = '', ...rest] = text.split(':')
  if (rest.length > 0 || !/^\d{0,10}$/.test(employee) || !/^[A-Za-z0-9]{0,4}$/.test(password))
    return null
  return { employee, password }
}

export function readLogin(): CsLogin | null {
  return decodeLogin(readJSON<unknown>(CS_LOGIN_KEY, null))
}

export function writeLogin(login: CsLogin): void {
  writeJSON(CS_LOGIN_KEY, encodeLogin(login))
}
