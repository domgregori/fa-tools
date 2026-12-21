import { describe, expect, it } from 'vitest'
import { choicesFrom, isEnd, parseFlowchart, type Flowchart } from '../../lib/flowchart'
import { REF_PATTERN, resolveRef } from '../cba/format'
import { sections } from '../cba/data'
import { KINDS, kindOf } from './kinds'
import text from '../../../content/flows/pay-protection.mmd?raw'

const parsed = parseFlowchart(text)
if (!parsed.ok) throw new Error(`pay-protection.mmd: ${parsed.message}`)
const chart: Flowchart = parsed.chart
const nodes = [...chart.nodes.values()]

describe('the Pay Protection chart', () => {
  it('starts at the question about what happened', () => {
    expect(chart.title).toBe('Pay Protection')
    expect(chart.start).toBe('S')
  })

  it('gives every result exactly one kind and a full answer', () => {
    const ends = nodes.filter((n) => isEnd(chart, n.id))
    expect(ends.length).toBeGreaterThanOrEqual(8)
    for (const n of ends) {
      const kinds = (n.classes ?? []).filter((c) => (KINDS as readonly string[]).includes(c))
      expect(kinds, n.id).toHaveLength(1)
      expect(kindOf(n), n.id).toBe(kinds[0])
      expect(n.detail ?? '', n.id).not.toBe('')
    }
  })

  it('asks a question with two or more answers at every other node', () => {
    for (const n of nodes.filter((x) => !isEnd(chart, x.id))) {
      expect(n.shape, n.id).toBe('decision')
      const choices = choicesFrom(chart, n.id)
      expect(choices.length, n.id).toBeGreaterThanOrEqual(2)
      for (const c of choices) expect(c.label, `${n.id}>${c.to}`).not.toBe('')
    }
  })

  it('reaches every node from the start', () => {
    const seen = new Set([chart.start])
    const queue = [chart.start]
    while (queue.length) {
      const id = queue.shift()!
      for (const c of choicesFrom(chart, id)) {
        if (!seen.has(c.to)) {
          seen.add(c.to)
          queue.push(c.to)
        }
      }
    }
    expect([...seen].sort()).toEqual([...chart.nodes.keys()].sort())
  })

  it('links every CBA reference to a real paragraph', () => {
    const refs = nodes.flatMap((n) =>
      [...(n.detail ?? '').matchAll(new RegExp(REF_PATTERN.source, REF_PATTERN.flags))].map(
        (m) => m[1],
      ),
    )
    expect(refs.length).toBeGreaterThan(10)
    for (const ref of refs) expect(resolveRef(sections, ref)?.id, ref).toBe(ref)
  })
})
