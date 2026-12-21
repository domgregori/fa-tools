/**
 * A light cipher that keeps phone numbers, emails and links out of plain text in the repo and in
 * the built files, so that simple scrapers do not find them.
 *
 * This is NOT security: the key is in this file, and anyone who reads the code can decode the
 * values. Do not use it for secrets.
 *
 * Format: "~" + base64url(UTF-8 bytes XOR a key stream). The key stream comes from the key and a
 * salt (the contact name), so the same number gives a different text in each row. The same input
 * always gives the same output, so encoding again makes no git diff.
 *
 * This file has no imports, so the Node script in scripts/contacts can use it too.
 */

const KEY = 'fa-tools/contacts/v1'
const MARK = '~'

/** FNV-1a, 32-bit. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mulberry32: a small, fast pseudo-random byte stream from a 32-bit seed. */
function keyStream(salt: string, length: number): Uint8Array {
  let seed = hash(`${KEY}\u0000${salt}`)
  const out = new Uint8Array(length)
  for (let i = 0; i < length; i++) {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    out[i] = ((t ^ (t >>> 14)) >>> 0) & 0xff
  }
  return out
}

function xor(bytes: Uint8Array, salt: string): Uint8Array {
  const stream = keyStream(salt, bytes.length)
  return bytes.map((b, i) => b ^ stream[i])
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

export function isEncoded(cell: string): boolean {
  return cell.startsWith(MARK)
}

/** Encodes a value. An empty value stays empty. A value that is already encoded is not changed. */
export function encode(text: string, salt: string): string {
  if (text === '' || isEncoded(text)) return text
  return MARK + toBase64Url(xor(new TextEncoder().encode(text), salt))
}

/** Decodes a value that encode() made with the same salt. Plain text is returned as it is. */
export function decode(cell: string, salt: string): string {
  if (!isEncoded(cell)) return cell
  return new TextDecoder().decode(xor(fromBase64Url(cell.slice(MARK.length)), salt))
}
