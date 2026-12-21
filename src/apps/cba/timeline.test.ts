import { describe, expect, it } from 'vitest'
import { sections } from './data'
import { REF_PATTERN, resolveRef, TIMELINE_ID } from './format'

const timeline = sections.find((s) => s.id === TIMELINE_ID)

describe('the Implementation Timeline section', () => {
  it('sits after Section 40 and before Letter 1', () => {
    const ids = sections.map((s) => s.id)
    const at = ids.indexOf(TIMELINE_ID)
    expect(at).toBeGreaterThan(-1)
    expect(ids[at - 1]).toBe('40')
    expect(ids[at + 1]).toBe('L1')
  })

  it('has one table for each date group, A to L', () => {
    const groups = timeline!.blocks.filter((b) => b.kind === 'para' && b.id)
    expect(groups.map((b) => b.label)).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
      'F',
      'G',
      'H',
      'I',
      'J',
      'K',
      'L',
    ])
    const tables = timeline!.blocks.filter((b) => b.kind === 'table')
    expect(tables).toHaveLength(12)
    const rows = tables.reduce((n, t) => n + (t.rows?.length ?? 0), 0)
    expect(rows).toBeGreaterThan(100)
  })

  it('links every contract reference to a real paragraph', () => {
    const cells = timeline!.blocks.flatMap((b) => (b.rows ?? []).flat().concat(b.text))
    const refs = cells.flatMap((c) =>
      [...c.matchAll(new RegExp(REF_PATTERN.source, REF_PATTERN.flags))].map((m) => m[1]),
    )
    expect(refs.length).toBeGreaterThan(100)
    const wrong = refs.filter((ref) => resolveRef(sections, ref)?.id !== ref)
    expect(wrong).toEqual([])
  })
})
