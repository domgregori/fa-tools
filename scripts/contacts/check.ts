// Stops when content/contacts/contacts.csv has a plain phone number, email or link.
// Run: npm run contacts:check
// With a path, it checks that file instead (the pre-commit hook passes the staged copy).

import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { findLeaks } from '../../src/apps/contacts/csv.ts'

const path =
  process.argv[2] ?? fileURLToPath(new URL('../../content/contacts/contacts.csv', import.meta.url))
const problems = existsSync(path) ? findLeaks(readFileSync(path, 'utf8')) : []
if (problems.length > 0) {
  console.error('content/contacts/contacts.csv has plain contact details:')
  for (const p of problems) console.error(`  - ${p}`)
  console.error('Edit contacts.plain.csv, then run: npm run contacts:encode')
  process.exit(1)
}
