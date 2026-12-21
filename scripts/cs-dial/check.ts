// Stops when content/cs-dial/phone-tree.toml has a plain phone number.
// Run: npm run cs-dial:check
// With a path, it checks that file instead (the pre-commit hook passes the staged copy).

import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { findTreeLeaks } from '../../src/apps/csdial/leaks.ts'

const path =
  process.argv[2] ??
  fileURLToPath(new URL('../../content/cs-dial/phone-tree.toml', import.meta.url))
const problems = existsSync(path) ? findTreeLeaks(readFileSync(path, 'utf8')) : []
if (problems.length > 0) {
  console.error('content/cs-dial/phone-tree.toml has a plain phone number:')
  for (const p of problems) console.error(`  - ${p}`)
  console.error('Encode it with: npm run cs-dial:encode -- <number>')
  process.exit(1)
}
