// Puts the RAP table of a PBS cover sheet PDF in content/rap/rap-times.csv.
// Run: npm run rap:import -- <cover-sheet.pdf> [--month DEC] [--keep 3] [--dry-run]
// Needs pdftotext (poppler). The month comes from the first page of the PDF, the line
// "December 2026 (02Dec26-31Dec26)"; --month sets it when that line is not found.
// The month's rows go in place of its old rows, or at the end; then only the last --keep
// months stay. The file is checked as the app reads it before it is written.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { findMonth, findRapRows, mergeMonth } from '../../src/apps/rap/import.ts'
import { MONTHS, parseRapTimes } from '../../src/apps/rap/times.ts'

const CSV = fileURLToPath(new URL('../../content/rap/rap-times.csv', import.meta.url))

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

const args = process.argv.slice(2)
const option = (name: string) => {
  const i = args.indexOf(name)
  if (i < 0) return undefined
  const value = args[i + 1]
  args.splice(i, 2)
  return value
}
const dryRun = args.includes('--dry-run')
if (dryRun) args.splice(args.indexOf('--dry-run'), 1)
const monthArg = option('--month')?.toUpperCase()
const keep = Number(option('--keep') ?? 3)
const pdf = args[0]
if (!pdf || args.length > 1)
  fail('Usage: npm run rap:import -- <cover-sheet.pdf> [--month DEC] [--keep 3] [--dry-run]')
if (!Number.isInteger(keep) || keep < 1) fail('--keep must be a whole number of 1 or more.')

function pdfText(...pages: string[]): string {
  try {
    return execFileSync('pdftotext', ['-layout', ...pages, pdf, '-'], { encoding: 'utf8' })
  } catch (e) {
    fail(`Could not read the PDF with pdftotext (install poppler): ${(e as Error).message}`)
  }
}
const text = pdfText()
const found = findMonth(pdfText('-f', '1', '-l', '1'))
if (found) console.log(`Bid month on page 1: ${found.line}`)
if (monthArg && found && monthArg !== found.month)
  console.log(`--month ${monthArg} is used, not ${found.month} from the PDF.`)
const month = monthArg ?? found?.month
if (!month)
  fail('No bid month on page 1 (like "December 2026 (02Dec26-31Dec26)"). Give it with --month DEC.')
if (!(MONTHS as readonly string[]).includes(month)) fail(`Not a month: ${month} (use JAN to DEC).`)

let rows
try {
  rows = findRapRows(text)
} catch (e) {
  fail((e as Error).message)
}

const before = readFileSync(CSV, 'utf8')
const after = mergeMonth(before, { month, rows }, keep)
let months
try {
  months = parseRapTimes(after)
} catch (e) {
  fail(`The new file would not be read by the app, so it was not written: ${(e as Error).message}`)
}

const old = (() => {
  try {
    return parseRapTimes(before)[month]
  } catch {
    return undefined
  }
})()
console.log(`${month}: ${rows.length} bases from ${pdf}`)
for (const r of rows) {
  const was = old?.[r.base]
  const line = before.split(/\r?\n/).find((l) => l.startsWith(`${month},${r.base},`))
  const now = [month, r.base, ...r.cells].join(',')
  const mark = !was ? 'new' : line === now ? 'same' : 'changed'
  console.log(`  ${r.base}  ${r.cells.join('  ')}  (${mark})`)
}
console.log(`Months in the file: ${Object.keys(months).join(', ')}`)

if (dryRun) console.log('Dry run: the file was not written.')
else if (after === before) console.log('No change.')
else {
  writeFileSync(CSV, after)
  console.log('Written: content/rap/rap-times.csv')
}
