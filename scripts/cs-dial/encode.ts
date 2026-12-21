// Prints the encoded text for phone or dial in content/cs-dial/phone-tree.toml.
//
// Run: npm run cs-dial:encode -- <the number>
// Then paste the output in the file, in quotes: dial = "~…"
// Node 24 runs this TypeScript file directly (type stripping), so no build step is needed.

import { encode } from '../../src/lib/cipher.ts'
import { TREE_SALT } from '../../src/apps/csdial/leaks.ts'

const value = process.argv.slice(2).join(' ').trim()
if (!value) {
  console.error('Give the value to encode, for example: npm run cs-dial:encode -- <the number>')
  process.exit(1)
}
console.log(encode(value, TREE_SALT))
