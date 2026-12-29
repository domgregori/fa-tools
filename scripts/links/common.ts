// Shared parts of the Links scripts (add, edit): the file, the options, the page check.

import { readFileSync, writeFileSync } from 'node:fs'
import type { Interface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { parseCsv, writeCsv } from '../../src/apps/contacts/csv.ts'
import {
  linkCell,
  linkRows,
  readLinks,
  sortLinks,
  splitTags,
  webLinks,
  type Link,
} from '../../src/apps/links/links.ts'

export const CSV = fileURLToPath(new URL('../../content/links/links.csv', import.meta.url))

/** The fields a person sets; added and last_checked are set by the scripts. */
export const TEXT_FIELDS = ['title', 'link', 'info', 'notes', 'tags'] as const
export type TextField = (typeof TEXT_FIELDS)[number]

export function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

/** YYYY-MM-DD, the local date. */
export const today = new Date().toLocaleDateString('en-CA')

export function loadLinks(): Link[] {
  return readLinks(parseCsv(readFileSync(CSV, 'utf8')))
}

export function saveLinks(links: Link[]): void {
  writeFileSync(CSV, writeCsv(linkRows(sortLinks(links))))
}

/**
 * Reads "--title value"-type options (the TEXT_FIELDS and the names in `more`) and the switches
 * in `switches`. Stops on an option it does not know.
 */
export function parseArgs(
  argv: string[],
  switches: string[],
  more: string[] = [],
): { values: Partial<Record<string, string>>; on: Set<string> } {
  const names = new Set([...TEXT_FIELDS, ...more].map((n) => `--${n}`))
  const values: Record<string, string> = {}
  const on = new Set<string>()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (switches.includes(a)) on.add(a)
    else if (names.has(a) && argv[i + 1] !== undefined) values[a.slice(2)] = argv[++i]
    else fail(`Unknown or empty option: ${a}`)
  }
  return { values, on }
}

/** "apfa.org/x" → "https://apfa.org/x", for each web link of the cell ("Form: apfa.org/f;…"). */
export function withScheme(cell: string): string {
  return linkCell(webLinks(cell).map((w) => ({ ...w, url: scheme(w.url) })))
}

function scheme(link: string): string {
  const l = link.trim()
  return l && !/^https?:\/\//i.test(l) ? 'https://' + l : l
}

/** Opens each web link of the cell. True when all of them answer. */
export async function checkPages(cell: string): Promise<boolean> {
  let all = true
  for (const w of webLinks(cell)) {
    if (webLinks(cell).length > 1) console.log(`${w.label || w.url}:`)
    if (!(await checkPage(w.url))) all = false
  }
  return all
}

/** Tags as typed ("Pay; Apfa") → the stored form (lowercase, no empty tags). */
export function tagsFrom(text: string): string[] {
  return splitTags(text.toLowerCase())
}

/** Opens the page. True when it answers; prints what happened. */
export async function checkPage(link: string): Promise<boolean> {
  try {
    const res = await fetch(link, {
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
      headers: { 'user-agent': 'Mozilla/5.0 (link check)' },
    })
    if (res.ok) {
      console.log(`Checked: the page answers (${res.status}).`)
      return true
    }
    if ([401, 403, 429].includes(res.status))
      console.log(
        `The site answers but refuses automatic checks (${res.status}). Open the link in a browser.`,
      )
    else console.log(`Warning: the page answers ${res.status}.`)
  } catch (e) {
    console.log(`Warning: could not open the page (${(e as Error).message}).`)
  }
  return false
}

/** The link, as the scripts print it. */
export function show(l: Link): void {
  const web = webLinks(l.link)
  if (web.length === 1) console.log(`${l.title}: ${web[0].url}`)
  else {
    console.log(l.title)
    for (const w of web) console.log(`  ${w.label}: ${w.url}`)
  }
  if (l.info) console.log(`  info: ${l.info}`)
  if (l.notes) console.log(`  notes: ${l.notes}`)
  if (l.tags.length) console.log(`  tags: ${l.tags.join('; ')}`)
  console.log(`  added: ${l.added || '-'}, last checked: ${l.lastChecked || '-'}`)
}

/** A question at the terminal. Ctrl+C or Ctrl+D stops with a short note, not an error. */
export async function ask(rl: Interface, question: string): Promise<string> {
  try {
    return await rl.question(question)
  } catch (e) {
    if ((e as { code?: string }).code !== 'ABORT_ERR') throw e
    console.log('\nStopped. Nothing was written.')
    process.exit(1)
  }
}
