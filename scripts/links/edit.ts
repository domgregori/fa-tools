// Changes or removes a link in content/links/links.csv.
// Run: npm run links:edit
//   It asks which link (type part of its title or address), then shows each value: type a new
//   value, press Enter to keep it, or type "-" to clear it. Or give the changes:
//   npm run links:edit -- --find "APFA Codes" --notes "New notes." --tags "codes;sabre"
// Options:
//   --find <text>   the link: part of its title or address (it must match one link)
//   --title, --link, --info, --notes, --tags <value>   the new values ("" clears a value)
//   --check         open the page again; when it answers, last_checked is today
//   --remove        remove the link (it asks first at the terminal)
//   --dry-run       show the result; write nothing
// A changed link is opened (as with --check). "added" does not change.

import { createInterface } from 'node:readline/promises'

import { listProblems, normalLink, type Link } from '../../src/apps/links/links.ts'
import {
  ask,
  checkPage,
  fail,
  loadLinks,
  parseArgs,
  saveLinks,
  show,
  tagsFrom,
  TEXT_FIELDS,
  today,
  withScheme,
  type TextField,
} from './common.ts'
import { checkSpelling, describe } from './spelling.ts'

const { values, on } = parseArgs(
  process.argv.slice(2),
  ['--check', '--remove', '--dry-run'],
  ['find'],
)
const tty = process.stdin.isTTY
const rl = tty ? createInterface({ input: process.stdin, output: process.stdout }) : null
const done = (code = 0): never => {
  rl?.close()
  process.exit(code)
}

const links = loadLinks()

// Find the link: by --find, else ask.
function matches(text: string): Link[] {
  const t = text.trim().toLowerCase()
  if (!t) return []
  const exact = links.filter((l) => l.title.toLowerCase() === t || l.link.toLowerCase() === t)
  if (exact.length > 0) return exact
  return links.filter((l) => l.title.toLowerCase().includes(t) || l.link.toLowerCase().includes(t))
}

let target: Link | undefined
let query = values.find
for (;;) {
  if (query === undefined) {
    if (!rl) fail('Give the link with --find <part of its title or address>.')
    query = await ask(rl, 'Which link? Part of its title or address: ')
  }
  const found = matches(query)
  if (found.length === 1) {
    target = found[0]
    break
  }
  if (found.length === 0) console.log(`No link matches "${query}".`)
  else {
    console.log(`${found.length} links match "${query}":`)
    found.forEach((l, i) => console.log(`  ${i + 1}. ${l.title}  (${l.link})`))
    if (rl) {
      const n = Number(await ask(rl, 'Number, or Enter to search again: '))
      if (Number.isInteger(n) && n >= 1 && n <= found.length) {
        target = found[n - 1]
        break
      }
    }
  }
  if (!rl) fail('Make --find match one link.')
  query = undefined
}

show(target)

// Remove.
if (on.has('--remove')) {
  if (rl) {
    const yes = (await ask(rl, `Remove "${target.title}"? Type yes: `)).trim().toLowerCase()
    if (yes !== 'yes') {
      console.log('Not removed.')
      done()
    }
  }
  const next = links.filter((l) => l !== target)
  if (on.has('--dry-run')) console.log(`Dry run: "${target.title}" would be removed.`)
  else {
    saveLinks(next)
    console.log(`Removed. content/links/links.csv has ${next.length} links.`)
  }
  done()
}

// The new values: from the options, else asked one by one (Enter keeps, "-" clears).
const current = (f: TextField) => (f === 'tags' ? target.tags.join(';') : target[f])
const given = TEXT_FIELDS.some((f) => values[f] !== undefined)
if (!given && rl) {
  console.log('Type a new value, press Enter to keep it, or type "-" to clear it.')
  for (const f of TEXT_FIELDS) {
    const answer = (await ask(rl, `${f} [${current(f)}]: `)).trim()
    if (answer === '-') values[f] = ''
    else if (answer !== '') values[f] = answer
  }
}

const edited: Link = { ...target }
for (const f of TEXT_FIELDS) {
  const v = values[f]
  if (v === undefined) continue
  if (f === 'tags') edited.tags = tagsFrom(v)
  else if (f === 'link') edited.link = withScheme(v)
  else edited[f] = v.trim()
}

const changed = TEXT_FIELDS.filter((f) =>
  f === 'tags' ? edited.tags.join(';') !== target.tags.join(';') : edited[f] !== target[f],
)
if (changed.length === 0 && !on.has('--check')) {
  console.log('No change.')
  done()
}

const others = links.filter((l) => l !== target)
const same = others.find((l) => normalLink(l.link) === normalLink(edited.link))
if (same) fail(`Not changed: this link is already in the list as "${same.title}".`)

// A new address is opened; --check opens the page again.
if (changed.includes('link') || on.has('--check')) {
  edited.lastChecked = (await checkPage(edited.link))
    ? today
    : changed.includes('link')
      ? ''
      : target.lastChecked
}

for (const m of await checkSpelling([edited]))
  console.log(`Spelling? ${describe(m, [edited]).replace(/^Row \d+, /, '')}`)

const next = [...others, edited]
const bad = listProblems(next)
if (bad.length > 0) fail(`Not changed: the file would have problems:\n  ${bad.join('\n  ')}`)

console.log(changed.length ? `Changed: ${changed.join(', ')}` : 'Checked again.')
show(edited)
if (on.has('--dry-run')) console.log('Dry run: the file was not written.')
else {
  saveLinks(next)
  console.log('Saved: content/links/links.csv')
}
done()
