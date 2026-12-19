import { describe, expect, it } from 'vitest'
import { parseSection, REF_PATTERN, resolveRef, sectionOrder } from './format'

/**
 * Safety net for contract updates: every "CBA x.y.z" a tool shows must exist in content/cba.
 * When a new contract or LOA removes or renumbers a paragraph, this test names the tool file
 * and the reference to fix.
 */
const contract = import.meta.glob('/content/cba/[0-9L]*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const source = import.meta.glob(['/src/**/*.ts', '/src/**/*.svelte', '!/src/**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const sections = Object.values(contract).map((text) => parseSection(text))

describe('contract files', () => {
  it('has Sections 1–40 and Letters 1–10, each once', () => {
    const ids = sections.map((s) => s.id).sort((a, b) => sectionOrder(a) - sectionOrder(b))
    const expected = [
      ...Array.from({ length: 40 }, (_, i) => String(i + 1)),
      ...Array.from({ length: 10 }, (_, i) => `L${i + 1}`),
    ]
    expect(ids).toEqual(expected)
  })

  it('every section has text', () => {
    const empty = sections.filter((s) => s.blocks.length === 0).map((s) => s.id)
    expect(empty).toEqual([])
  })
})

describe('CBA references in the tools', () => {
  const refs: Array<{ file: string; ref: string }> = []
  for (const [file, text] of Object.entries(source)) {
    for (const match of text.matchAll(new RegExp(REF_PATTERN.source, 'g'))) {
      refs.push({ file, ref: match[1] })
    }
  }

  it('finds the references (the scan works)', () => {
    expect(refs.length).toBeGreaterThan(10)
  })

  it('every reference points to an existing paragraph, not a fallback', () => {
    const broken = refs
      .filter(({ ref }) => resolveRef(sections, ref)?.id !== ref)
      .map(({ file, ref }) => `${file}: CBA ${ref}`)
    expect([...new Set(broken)]).toEqual([])
  })
})
