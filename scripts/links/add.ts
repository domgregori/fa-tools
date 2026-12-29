// Adds a link to content/links/links.csv.
// Run: npm run links:add
//   It asks for each value. Or give them:
//   npm run links:add -- --title "APFA Codes" --link https://www.apfa.org/codes/ \
//     --info APFA --notes "Sabre codes." --tags "codes;removal"   [--no-check] [--dry-run]
//   Two or more links: --link "Guide: https://a.org/guide;Form: https://a.org/form"
// "added" is today. The script opens the link: when the page answers, "last_checked" is today too.
// It stops on a link that is already in the list, or a value the app cannot use. It warns about
// a word it cannot spell check (see npm run links:spell).

import { createInterface } from 'node:readline/promises'

import {
  linkProblems,
  listProblems,
  sharedLink,
  sortLinks,
  type Link,
} from '../../src/apps/links/links.ts'
import {
  ask,
  checkPages,
  fail,
  loadLinks,
  parseArgs,
  saveLinks,
  show,
  tagsFrom,
  today,
  withScheme,
} from './common.ts'
import { checkSpelling, describe } from './spelling.ts'

const { values, on } = parseArgs(process.argv.slice(2), ['--no-check', '--dry-run'])

// Ask for the values that are not given, when a person is at the terminal.
if (process.stdin.isTTY) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const askFor = async (key: string, question: string) => {
    if (values[key] === undefined) values[key] = (await ask(rl, question)).trim()
  }
  await askFor('title', 'Title (shown in bold): ')
  await askFor('link', 'Link (https://…; for 2 or more: Label: https://…;Label: https://…): ')
  await askFor('info', 'Info (one short line, optional): ')
  await askFor('notes', 'Notes (optional): ')
  await askFor('tags', 'Tags for search, with ; between them (optional): ')
  rl.close()
}

const entry: Link = {
  title: (values.title ?? '').trim(),
  info: (values.info ?? '').trim(),
  link: withScheme(values.link ?? ''),
  notes: (values.notes ?? '').trim(),
  tags: tagsFrom(values.tags ?? ''),
  added: today,
  lastChecked: '',
}
const problems = linkProblems(entry)
if (problems.length > 0) fail(`Not added: ${problems.join('; ')}.`)

const links = loadLinks()
const same = sharedLink(entry, links)
if (same) fail(`Not added: this link is already in the list as "${same.title}".`)
if (links.some((l) => l.title.toLowerCase() === entry.title.toLowerCase()))
  console.log(`Note: another link has the title "${entry.title}".`)

// Open the link: a page that answers is checked today.
if (!on.has('--no-check') && (await checkPages(entry.link))) entry.lastChecked = today

// Spelling: a warning only, because names and codes are often correct words it does not know.
for (const m of await checkSpelling([entry]))
  console.log(`Spelling? ${describe(m, [entry]).replace(/^Row \d+, /, '')}`)

const next = sortLinks([...links, entry])
const bad = listProblems(next)
if (bad.length > 0) fail(`Not added: the file would have problems:\n  ${bad.join('\n  ')}`)

show(entry)
if (on.has('--dry-run')) console.log('Dry run: the file was not written.')
else {
  saveLinks(next)
  console.log(`Added. content/links/links.csv has ${next.length} links.`)
}
