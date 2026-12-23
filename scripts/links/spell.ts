// Spell check of content/links/links.csv: title, info, notes and tags.
// Run: npm run links:spell
//   It lists each word it does not know, with suggestions, and stops (exit 1) when there is one.
//   A correct word it does not know (a name, a code): add it to content/links/words.txt, or
//   npm run links:spell -- --add Sabre DECS

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseCsv } from '../../src/apps/contacts/csv.ts'
import { readLinks } from '../../src/apps/links/links.ts'
import { addWords, checkSpelling, describe } from './spelling.ts'

const args = process.argv.slice(2)
if (args[0] === '--add') {
  const added = addWords(args.slice(1))
  console.log(added.length ? `Added to words.txt: ${added.join(', ')}` : 'No new words.')
  if (args.length === 1) process.exit(1)
} else if (args.length > 0) {
  console.error('Usage: npm run links:spell   or   npm run links:spell -- --add <word> [<word> …]')
  process.exit(1)
}

const CSV = fileURLToPath(new URL('../../content/links/links.csv', import.meta.url))
const links = readLinks(parseCsv(readFileSync(CSV, 'utf8')))
const found = await checkSpelling(links)
if (found.length === 0) {
  console.log(`No spelling problems in ${links.length} links.`)
} else {
  console.log(`${found.length} word${found.length === 1 ? '' : 's'} to check:`)
  for (const m of found) console.log(`  ${describe(m, links)}`)
  console.log(
    'Fix the word in links.csv, or add a correct word: npm run links:spell -- --add <word>',
  )
  process.exit(1)
}
