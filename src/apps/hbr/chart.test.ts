import { describe, expect, it } from 'vitest'
import { choicesFrom, isEnd, parseFlowchart, type Flowchart } from '../../lib/flowchart'
import { REF_PATTERN, resolveRef } from '../cba/format'
import { sections } from '../cba/data'
import { findApp } from '../registry'
import { HBR_KINDS } from './kinds'
import text from '../../../content/flows/hbr-doubleup.mmd?raw'
import hoursOfService from '../../../content/cba/11-hours-of-service.md?raw'
import reserve from '../../../content/cba/12-reserve-duty.md?raw'
import international from '../../../content/cba/14-international-flying.md?raw'
import scheduling from '../../../content/cba/10-scheduling.md?raw'

const parsed = parseFlowchart(text)
if (!parsed.ok) throw new Error(`hbr-doubleup.mmd: ${parsed.message}`)
const chart: Flowchart = parsed.chart
const nodes = [...chart.nodes.values()]
const nodeText = (id: string) => chart.nodes.get(id)?.text ?? ''

/** "11:00" → minutes. */
const minutes = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + m
}
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`

describe('the HBR and Double Ups chart', () => {
  it('starts at the question about what to check', () => {
    expect(chart.title).toBe('HBR and Double Ups')
    expect(chart.start).toBe('S')
    expect(choicesFrom(chart, 'S')).toHaveLength(3)
  })

  it('gives every result exactly one kind and a full answer', () => {
    const ends = nodes.filter((n) => isEnd(chart, n.id))
    expect(ends.length).toBe(9 * 3 + 6 + 6)
    for (const n of ends) {
      const kinds = (n.classes ?? []).filter((c) => c in HBR_KINDS)
      expect(kinds, n.id).toHaveLength(1)
      expect(n.detail ?? '', n.id).not.toBe('')
    }
  })

  it('asks a question with two or more answers, or shows a step with Next, at every other node', () => {
    for (const n of nodes.filter((x) => !isEnd(chart, x.id))) {
      const choices = choicesFrom(chart, n.id)
      if (n.shape === 'decision') {
        expect(choices.length, n.id).toBeGreaterThanOrEqual(2)
        for (const c of choices) expect(c.label, `${n.id}>${c.to}`).not.toBe('')
      } else {
        // A step: one plain arrow, so the app shows Next.
        const out = chart.edges.filter((e) => e.from === n.id)
        expect(n.shape, n.id).toBe('box')
        expect(out, n.id).toHaveLength(1)
        expect(out[0].label, n.id).toBe('')
      }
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
    expect(refs.length).toBeGreaterThan(30)
    for (const ref of refs) expect(resolveRef(sections, ref)?.id, ref).toBe(ref)
  })
})

describe('links to other tools', () => {
  it('link each mention of Pay Protection to the tool', () => {
    const details = nodes.map((n) => n.detail ?? '').join('\n')
    const links = [...details.matchAll(/\[([^\]]+)\]\(#\/([a-z-]+)\)/g)]
    expect(links.length).toBe(9)
    for (const [, label, id] of links) expect(findApp(id)?.name, id).toBe(label)
    // No plain mention is left.
    expect(details.replace(/\[Pay Protection\]\(#\/pay\)/g, '')).not.toContain('Pay Protection')
  })
})

describe('the home base rest numbers', () => {
  // The contractual rest, with the words of the contract that give it.
  const rest: Array<[id: string, rest: string, source: string, words: string]> = [
    ['DL', '11:00', hoursOfService, 'no less than eleven (11) hours rest'],
    ['DR', '12:00', reserve, 'no less than twelve (12) hours rest'],
    ['N14', '12:00', international, 'no less than twelve (12) hours rest'],
    ['NMR', '12:00', international, 'no less than twelve (12) hours rest'],
    ['HI', '14:30', international, 'fourteen (14) hours and thirty (30) minutes rest'],
    ['INR', '14:30', international, 'fourteen (14) hours and thirty (30) minutes rest'],
    ['IMR', '14:30', international, 'fourteen (14) hours and thirty (30) minutes rest'],
    ['ILR', '36:00', international, 'thirty-six (36) hour rest'],
    ['IXL', '48:00', international, 'no less than forty-eight (48) hours'],
  ]

  it('are the contractual rest of CBA 11.I, 12.E.1 and 14.H', () => {
    for (const [id, hours, source, words] of rest) {
      expect(source, id).toContain(words)
      expect(nodeText(`${id}r`), id).toContain(`: ${hours} home base rest`)
    }
  })

  it('add the 45 minute and 1:30 buffers of CBA 10.D.12.a', () => {
    expect(scheduling).toContain('plus forty-five (45) minutes')
    expect(scheduling).toContain('plus one (1) hour and thirty (30) minutes')
    for (const [id, hours] of rest) {
      // TTS, ETB and PBS use the rest of 11.I and 14.H: a domestic Reserve also gets 11:00 + 0:45.
      const base = id === 'DR' ? '11:00' : hours
      expect(nodeText(`${id}p`), id).toBe(
        `Pick up with at least ${hm(minutes(base) + 45)} between the trips`,
      )
      // FAR rest is 10:00, and Extended Long Range can only be waived to 24:00 (CBA 14.H.3).
      const far = id === 'IXL' ? '24:00' : '10:00'
      expect(nodeText(`${id}w`), id).toBe(`Waive to ${hm(minutes(far) + 90)} between the trips`)
    }
    expect(international).toContain('may only be waived to a minimum of twenty- four (24) hours')
  })
})

describe('the double up and VE answers', () => {
  it('use the 30 minute double up buffer of CBA 2.N and 10.D.12.c', () => {
    expect(scheduling).toContain('separated by thirty (30) minutes from check-out to check-in')
    expect(nodeText('DB')).toBe('30 minutes between the trips')
  })

  it('give the domestic VE limit of 4 hours, with 200% and 300% pay (CBA 11.O.1)', () => {
    expect(hoursOfService).toContain('may be required to work up to a maximum of four (4) hours')
    expect(chart.nodes.get('VD')?.detail).toContain('200% pay')
    expect(chart.nodes.get('VD')?.detail).toContain('300% pay')
  })
})
