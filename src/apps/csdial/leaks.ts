/**
 * The phone tree file keeps its number encoded (src/lib/cipher.ts, with TREE_SALT). This file
 * has no other app imports, so the scripts in scripts/cs-dial can load it with Node.
 */
import { parse } from 'smol-toml'

/** The salt for phone and dial in the file (scripts/cs-dial/encode.ts). */
export const TREE_SALT = 'cs-dial'

/** The mark at the start of an encoded value (as isEncoded in src/lib/cipher.ts). */
const MARK = '~'

/**
 * Plain numbers in the phone tree file: phone and dial must be encoded, and no line may hold a
 * phone number. The pre-commit hook and a test use this (scripts/cs-dial/check.ts).
 */
export function findTreeLeaks(text: string): string[] {
  const problems: string[] = []
  let data: Record<string, unknown>
  try {
    data = parse(text) as Record<string, unknown>
  } catch {
    return ['the file is not TOML']
  }
  for (const key of ['phone', 'dial']) {
    const v = data[key]
    if (typeof v === 'string' && !v.startsWith(MARK)) problems.push(`${key} is not encoded`)
  }
  text.split('\n').forEach((line, i) => {
    if (/\d[\d ().-]{5,}\d/.test(line) && (line.match(/\d/g) ?? []).length >= 7)
      problems.push(`line ${i + 1} has a phone number: ${line.trim()}`)
  })
  return problems
}
