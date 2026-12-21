// Writes content/contacts/contacts.csv (committed, encoded) from
// content/contacts/contacts.plain.csv (local only, gitignored).
//
// Run: npm run contacts:encode
// Node 24 runs this TypeScript file directly (type stripping), so no build step is needed.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { encode } from '../../src/lib/cipher.ts'
import {
  mapSecrets,
  phoneProblems,
  readContacts,
  writeContacts,
} from '../../src/apps/contacts/csv.ts'

const dir = fileURLToPath(new URL('../../content/contacts/', import.meta.url))
const plainPath = dir + 'contacts.plain.csv'
const outPath = dir + 'contacts.csv'

if (!existsSync(plainPath)) {
  console.error(`Not found: ${plainPath}`)
  console.error('Make it with the header: name,group,base,phone,email,website,notes')
  process.exit(1)
}

const contacts = readContacts(readFileSync(plainPath, 'utf8'))
const nameless = contacts.filter((c) => c.name === '')
if (nameless.length > 0) {
  console.error(`${nameless.length} row(s) have no name. Each contact needs a name.`)
  process.exit(1)
}

const badPhones = contacts.flatMap((c) => phoneProblems(c.phone).map((p) => `${c.name}: ${p}`))
if (badPhones.length > 0) {
  console.error('Phone numbers must be + and digits, with no spaces:')
  for (const p of badPhones) console.error(`  - ${p}`)
  process.exit(1)
}

const text = writeContacts(mapSecrets(contacts, encode))
const before = existsSync(outPath) ? readFileSync(outPath, 'utf8') : ''
if (text === before) {
  console.log(`No change: ${contacts.length} contacts.`)
} else {
  writeFileSync(outPath, text)
  console.log(`Wrote ${contacts.length} contacts to content/contacts/contacts.csv`)
}
