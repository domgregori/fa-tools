// Spell check of the words people read in content/links/links.csv: title, info, notes and tags.
// Used by scripts/links/spell.ts and scripts/links/add.ts. Uses cspell (a dev dependency only).

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spellCheckDocument } from 'cspell-lib'
import type { Link } from '../../src/apps/links/links.ts'

export const WORDS = fileURLToPath(new URL('../../content/links/words.txt', import.meta.url))

/** The fields that are checked. The link itself is not text. */
export const SPELL_FIELDS = ['title', 'info', 'notes', 'tags'] as const
type Field = (typeof SPELL_FIELDS)[number]

export interface Misspelling {
  /** Index of the link in the list. */
  index: number
  field: Field
  word: string
  suggestions: string[]
}

/** The words of words.txt (no comments, no blank lines). */
export function readWords(): string[] {
  return readFileSync(WORDS, 'utf8')
    .split(/\r?\n/)
    .map((w) => w.trim())
    .filter((w) => w && !w.startsWith('#'))
}

/** Adds words to words.txt, sorted, each one time. Returns the words that were new. */
export function addWords(words: string[]): string[] {
  const text = readFileSync(WORDS, 'utf8')
  const head = text.split(/\r?\n/).filter((l) => l.trim().startsWith('#'))
  const now = readWords()
  const seen = new Set(now.map((w) => w.toLowerCase()))
  const added = words.map((w) => w.trim()).filter((w) => w && !seen.has(w.toLowerCase()))
  const all = [...now, ...added].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
  writeFileSync(WORDS, [...head, ...all].join('\n') + '\n')
  return added
}

/** Each word cspell does not know, in the fields of each link, with up to 3 suggestions. */
export async function checkSpelling(links: Link[]): Promise<Misspelling[]> {
  // One document: one line for each field of each link, so a word maps back to its place.
  const places: Array<{ index: number; field: Field; start: number }> = []
  let text = ''
  links.forEach((l, index) => {
    for (const field of SPELL_FIELDS) {
      const value = field === 'tags' ? l.tags.join(' ') : l[field]
      places.push({ index, field, start: text.length })
      text += value.replace(/\n/g, ' ') + '\n'
    }
  })
  const result = await spellCheckDocument(
    { uri: 'text://links.txt', text, languageId: 'plaintext', locale: 'en-US' },
    { noConfigSearch: true, generateSuggestions: true, numSuggestions: 3 },
    { words: readWords(), ignoreRandomStrings: true },
  )
  return result.issues.map((issue) => {
    const place = places.findLast((p) => p.start <= issue.offset)!
    return {
      index: place.index,
      field: place.field,
      word: issue.text,
      suggestions: (issue.suggestions ?? []).slice(0, 3),
    }
  })
}

/** One line for a person: 'Row 3, APFA Codes, notes: "recieve" (receive, relieve?)'. */
export function describe(m: Misspelling, links: Link[]): string {
  const hint = m.suggestions.length ? ` (${m.suggestions.join(', ')}?)` : ''
  return `Row ${m.index + 2}, ${links[m.index].title || 'no title'}, ${m.field}: "${m.word}"${hint}`
}
