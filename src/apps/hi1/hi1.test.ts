import { describe, expect, it } from 'vitest'
import lineholderSample from '../../../tests/data/hi1-lineholder.txt?raw'
import reserveSample from '../../../tests/data/hi1-reserve.txt?raw'
import training from '../../../tests/data/hi1-training.txt?raw'
import portal from '../../../tests/data/hi1-portal.txt?raw'
import { formatMinutes, parseHi1, toMinutes } from './hi1'

const lineholder = parseHi1(lineholderSample)
const reserve = parseHi1(reserveSample)

const sequences = (p: typeof lineholder) =>
  p.entries
    .filter((e) => e.kind === 'sequence')
    .map((e) => ({
      seq: e.seq,
      firstDay: e.firstDay,
      lastDay: e.lastDay,
      rmv: e.rmv,
      add: e.add,
      position: e.position,
      credit: e.credit,
      removed: e.removed,
      flights: e.flights.map((f) => f.raw),
      ron: e.ron,
      ab: e.ab,
      pt: e.pt,
      ...(e.tafb === undefined ? {} : { tafb: e.tafb }),
      layovers: e.layovers,
      notes: e.notes,
    }))

describe('times', () => {
  it('reads hours.minutes as minutes', () => {
    expect(toMinutes('17.10')).toBe(1030)
    expect(toMinutes('0.00')).toBe(0)
    expect(toMinutes('abc')).toBeNaN()
  })

  it('writes minutes as hours:minutes', () => {
    expect(formatMinutes(1030)).toBe('17:10')
    expect(formatMinutes(0)).toBe('0:00')
    expect(formatMinutes(5)).toBe('0:05')
    expect(formatMinutes(-5)).toBe('-0:05')
  })
})

describe('the lineholder sample', () => {
  it('reads the month, the time and the base', () => {
    expect(lineholder.monthEnding).toBe('31DEC26')
    expect(lineholder.asOf).toBe('27DEC26/1406')
    expect(lineholder.base).toBe('DFW')
  })

  it('reads the header fields in order', () => {
    expect(lineholder.header).toEqual([
      { key: 'SC', value: 'Y' },
      { key: 'NWAV', value: '' },
      { key: 'ASG', value: '0' },
      { key: 'RSVCOT', value: '' },
      { key: 'DO', value: '07W' },
      { key: 'PNC', value: '0.00' },
      { key: 'PROJ', value: '54.20' },
      { key: 'GTD', value: '39.20' },
      { key: 'PPROJ', value: '54.20' },
      { key: 'PMAX', value: '115.00' },
      { key: 'TTS MMAX', value: '98.25' },
      { key: 'MTHLY FLEX', value: '0.00' },
      { key: 'GUAR ORIG', value: '0.00' },
      { key: 'ADJ', value: '0.00' },
      { key: 'PENDING', value: 'N' },
      { key: 'D EXP', value: '8.21' },
      { key: 'I EXP', value: '115.33' },
      { key: 'MISC EXP', value: '0.00' },
      { key: 'PREM', value: 'N' },
      { key: 'LANG', value: '0.00' },
      { key: 'LAST', value: '2543/27 41012/28' },
    ])
  })

  it('does not keep the name, the employee numbers or the phone numbers', () => {
    const json = JSON.stringify(lineholder)
    for (const secret of ['SAMPLE', '10000', '100000', '1234-', '555-'])
      expect(json).not.toContain(secret)
  })

  it('places every line', () => {
    expect(lineholder.unread).toEqual([])
  })

  it('reads the sequences in order', () => {
    expect(sequences(lineholder)).toEqual([
      {
        seq: '2545',
        firstDay: 5,
        lastDay: 5,
        rmv: 'OE',
        add: '',
        position: 'FA6',
        credit: 0,
        removed: true,
        flights: ['X3184', 'X574'],
        layovers: [],
        notes: ['OPT EXCH - SEE LEG DETAIL'],
        ron: [],
        ab: 0,
        pt: 0,
      },
      {
        seq: '683',
        firstDay: 5,
        lastDay: 8,
        rmv: '',
        add: 'TT',
        position: 'FA7',
        credit: 1030,
        removed: false,
        flights: ['-995', '-906'],
        ron: [6, 7],
        ab: 1030,
        pt: 0,
        tafb: toMinutes('59.28'),
        layovers: [{ city: 'GRU', halfDays: 6 }],
        notes: ['MIDSEQ 24 - SEE LEG DETAIL'],
      },
      {
        seq: '2545',
        firstDay: 11,
        lastDay: 11,
        rmv: '',
        add: '',
        position: 'FA8',
        credit: 300,
        removed: false,
        flights: ['-3184', '-574'],
        notes: [],
        layovers: [],
        ron: [],
        ab: 300,
        pt: 0,
      },
      {
        seq: '688',
        firstDay: 17,
        lastDay: 19,
        rmv: '',
        add: 'TT',
        position: 'FA6',
        credit: 1030,
        removed: false,
        flights: ['-925', '-958'],
        ron: [18],
        ab: 1030,
        pt: 0,
        tafb: toMinutes('56.05'),
        layovers: [{ city: 'GRU', halfDays: 6 }],
        notes: ['MIDSEQ 24 - SEE LEG DETAIL'],
      },
      {
        seq: '2543',
        firstDay: 19,
        lastDay: 19,
        rmv: 'OE',
        add: '',
        position: 'FA6',
        credit: 0,
        removed: true,
        flights: ['X3308', 'X574'],
        layovers: [],
        ron: [],
        ab: 0,
        pt: 0,
        notes: ['OPT EXCH - SEE LEG DETAIL'],
      },
      {
        seq: '2543',
        firstDay: 27,
        lastDay: 27,
        rmv: '',
        add: '',
        position: 'FA6',
        credit: 300,
        removed: false,
        flights: ['-3308', '-574'],
        notes: [],
        layovers: [],
        ron: [],
        ab: 300,
        pt: 0,
      },
      {
        seq: '41012',
        firstDay: 28,
        lastDay: 29,
        rmv: '',
        add: 'OT',
        position: 'FA8',
        credit: 600,
        removed: false,
        flights: ['-9739', 'D609'],
        notes: [],
        ron: [],
        ab: 600,
        pt: 0,
        tafb: toMinutes('33.17'),
        layovers: [{ city: 'PHX', halfDays: 4 }],
      },
      {
        seq: '682',
        firstDay: 29,
        lastDay: 29,
        rmv: 'OE',
        add: '',
        position: 'FA3',
        credit: 0,
        removed: true,
        flights: ['X995'],
        layovers: [],
        ron: [],
        ab: 0,
        pt: 0,
        notes: ['OPT EXCH - SEE LEG DETAIL'],
      },
    ])
  })

  it('reads the rows of numbers of the sequences', () => {
    const six83 = lineholder.entries.find((e) => e.kind === 'sequence' && e.seq === '683')!
    expect(six83.kind === 'sequence' && six83.rows).toEqual([
      { sked: 515, act: 478, grtr: 515 },
      { sked: 515, sttl: 1030, act: 493, grtr: 515, gttl: 1030 },
    ])
    const fourTen12 = lineholder.entries.find((e) => e.kind === 'sequence' && e.seq === '41012')!
    expect(fourTen12.kind === 'sequence' && fourTen12.rows).toEqual([
      { sked: 305 },
      { sked: 295, sttl: 600 },
    ])
  })

  it('reads the flight marks', () => {
    const fourTen12 = sequences(lineholder).find((s) => s.seq === '41012')!
    expect(fourTen12.flights).toEqual(['-9739', 'D609'])
    const d609 = lineholder.entries
      .flatMap((e) => (e.kind === 'sequence' ? e.flights : []))
      .find((f) => f.raw === 'D609')
    expect(d609).toEqual({ raw: 'D609', mark: 'D', number: '609' })
    const x3184 = lineholder.entries
      .flatMap((e) => (e.kind === 'sequence' ? e.flights : []))
      .find((f) => f.raw === 'X3184')
    expect(x3184).toEqual({ raw: 'X3184', mark: 'X', number: '3184' })
    const n995 = lineholder.entries
      .flatMap((e) => (e.kind === 'sequence' ? e.flights : []))
      .find((f) => f.raw === '-995')
    expect(n995).toEqual({ raw: '-995', mark: '-', number: '995' })
  })

  it('reads the item of day 17', () => {
    expect(lineholder.entries.filter((e) => e.kind === 'item')).toEqual([
      { kind: 'item', day: 17, st: '61', name: 'HLDGTME', numbers: { grtr: 120, gttl: 0 } },
    ])
  })

  it('reads the off days', () => {
    const off = lineholder.entries.filter((e) => e.kind === 'off').map((e) => e.day)
    expect(off).toEqual([2, 3, 4, 9, 10, 12, 13, 14, 15, 16, 20, 21, 22, 23, 24, 25, 26, 30, 31])
  })

  it('adds the credit of the sequences that are not removed', () => {
    expect(lineholder.creditTotal).toBe(toMinutes('54.20'))
    expect(toMinutes('54.20')).toBe(3260)
  })
})

describe('the reserve sample', () => {
  it('reads the header fields', () => {
    expect(reserve.base).toBe('')
    const field = (key: string) => reserve.header.find((f) => f.key === key)
    expect(field('ASG')).toEqual({ key: 'ASG', value: '8' })
    expect(field('RSVCOT')).toEqual({ key: 'RSVCOT', value: '44.27' })
    expect(field('PNC')).toEqual({ key: 'PNC', value: '13.52' })
    expect(field('TTS MMAX')).toEqual({ key: 'TTS MMAX', value: '108.08' })
    expect(field('LANG')).toEqual({ key: 'LANG', value: '0.00', code: 'SP' })
  })

  it('reads the entries in order', () => {
    expect(reserve.entries).toEqual([
      { kind: 'duty', day: 8, st: '62', name: 'FD', from: '0000', to: '2400' },
      { kind: 'item', day: 9, st: '62', name: 'GUARPREM', numbers: { grtr: 116, gttl: 0 } },
      { kind: 'item', day: 9, st: '62', name: 'HLDGTME', numbers: { grtr: 120, gttl: 0 } },
      { kind: 'duty', day: 9, st: '62', name: 'GD', from: '0000', to: '2400' },
      {
        kind: 'sequence',
        seq: '3709',
        firstDay: 9,
        lastDay: 9,
        st: '62',
        rmv: '',
        add: 'OR',
        position: 'FA2',
        flights: [
          { raw: '-1427', mark: '-', number: '1427' },
          { raw: 'C1427', mark: 'C', number: '1427' },
          { raw: 'C1427', mark: 'C', number: '1427' },
        ],
        rows: [{ sked: 180, sttl: 180, act: 104, grtr: 184, gttl: 0 }],
        rowDays: [9],
        ron: [],
        ab: 0,
        pt: 0,
        layovers: [],
        notes: ['AIR INTERRUPTION - SEE LEG DETAIL'],
        credit: 0,
        removed: false,
        training: false,
        classes: [],
        times: [],
        info: [],
      },
      { kind: 'duty', day: 10, st: '62', name: 'GD', from: '0000', to: '2400' },
      { kind: 'off', day: 11, st: '62' },
      { kind: 'item', day: 12, st: '62', name: 'ABVG SIT', numbers: { grtr: 15, gttl: 0 } },
      { kind: 'duty', day: 15, st: '62', name: 'RAP C', from: '1000', to: '2200' },
      { kind: 'item', day: 16, st: '62', name: 'SIT TIME', numbers: { grtr: 25, gttl: 0 } },
    ])
  })

  it('adds the credit of the items only', () => {
    expect(reserve.creditTotal).toBe(0)
    expect(reserve.unread).toEqual([])
  })
})

describe('parseHi1', () => {
  it('throws when the text is not an HI1', () => {
    expect(() => parseHi1('hello')).toThrow('Not an HI1')
  })

  it('reads a row with a non-ASCII character as a space', () => {
    const p = parseHi1(
      [
        ' DD ST RMV ADD SEQ    FLT    FLT   SKED  STTL   ACT  GRTR  GTTL',
        '31¥61         18206  FA4   -2912',
      ].join('\n'),
    )
    expect(p.entries).toHaveLength(1)
    const seq = p.entries[0]
    expect(seq.kind === 'sequence' && seq.seq).toBe('18206')
    expect(seq).toMatchObject({
      kind: 'sequence',
      firstDay: 31,
      st: '61',
      position: 'FA4',
      flights: [{ raw: '-2912', mark: '-', number: '2912' }],
    })
  })

  it('gives the same result with Windows line ends', () => {
    const windows = parseHi1(lineholderSample.replace(/\r?\n/g, '\r\n'))
    expect(windows).toEqual(lineholder)
  })

  it('skips text pasted before the MONTH ENDING line', () => {
    const extra = 'some notes from the user\nmore text\n\n' + lineholderSample
    const p = parseHi1(extra)
    expect(p.entries).toEqual(lineholder.entries)
  })
})

describe('parseHi1 header fields of the FOS guide', () => {
  it('reads SBY, U/S, H/G, the sick hours and LOCKED', () => {
    const text = [
      'MONTH ENDING 31DEC26 AS OF 27DEC26/1406                    SC-Y',
      '                                          ASG 3  SBY 2     NWAV',
      'U/S 1.30  H/G 2.00',
      'AVBL SK 40.00  SK USED MTD 5.00  TTL SK USED 12.30',
      'LOCKED  2543/27',
      ' DD ST RMV ADD SEQ    FLT    FLT   SKED  STTL   ACT  GRTR  GTTL',
      ' 01 62',
    ].join('\n')
    const fields = Object.fromEntries(parseHi1(text).header.map((f) => [f.key, f.value]))
    expect(fields).toMatchObject({
      SBY: '2',
      'U/S': '1.30',
      'H/G': '2.00',
      'AVBL SK': '40.00',
      'SK USED MTD': '5.00',
      'TTL SK USED': '12.30',
      LOCKED: '2543/27',
    })
  })
})

describe('parseHi1 training sample', () => {
  const h = parseHi1(training)
  const seqs = h.entries.filter((e) => e.kind === 'sequence')

  it('reads every line, and the total equals PROJ', () => {
    expect(h.unread).toEqual([])
    expect(h.creditTotal).toBe(toMinutes('65.17'))
    expect(JSON.stringify(h)).not.toMatch(/SAMPLE|20000|555-/)
  })

  it('reads the training sequence: classes, times, deadheads and its TAFB line', () => {
    const t = seqs.find((e) => e.seq === '31006')
    expect(t).toMatchObject({
      firstDay: 26,
      lastDay: 27,
      rmv: 'TI',
      removed: false,
      training: true,
      info: ['CQ CLS 2'],
      times: [
        { day: 26, time: '0917' },
        { day: 27, time: '1954' },
      ],
      classes: [
        { day: 26, room: 'CL83', from: '1430', to: '1945' },
        { day: 27, room: 'CL83', from: '0730', to: '1430' },
      ],
      tafb: toMinutes('34.37'),
      layovers: [{ city: 'DFW', halfDays: 4 }],
    })
    expect(t?.flights.map((f) => f.raw)).toEqual(['D1728', 'D3133'])
  })

  it('keeps two sequences with the same number apart, and reads two layover cities', () => {
    const twice = seqs.filter((e) => e.seq === '3894')
    expect(twice.map((e) => [e.firstDay, e.lastDay, e.tafb])).toEqual([
      [1, 2, toMinutes('27.15')],
      [3, 4, toMinutes('27.15')],
    ])
    expect(seqs.find((e) => e.seq === '4481')?.layovers).toEqual([
      { city: 'SDQ', halfDays: 3 },
      { city: 'STI', halfDays: 2 },
    ])
    const removed = seqs.find((e) => e.seq === '4309')
    expect(removed?.removed).toBe(true)
    expect(removed?.flights.map((f) => f.mark)).toEqual(['X', 'X', 'X', 'X'])
  })
})

describe('parseHi1 Crew Portal sample (HI Commands → HI1)', () => {
  const h = parseHi1(portal)
  const field = (key: string) => h.header.find((f) => f.key === key)?.value

  it('reads the extra header lines, with PREM once', () => {
    expect(h.unread).toEqual([])
    expect(h.header.filter((f) => f.key === 'PREM')).toHaveLength(1)
    expect(field('PREM')).toBe('N / 0.00')
    expect(field('H/G')).toBe('2.00')
    expect(field('TTL SK USED')).toBe('527.11')
    expect(field('SK M/U')).toBe('0.00')
    expect(field('SK M/U MTD')).toBe('0.00')
    expect(field('SK RESTORAL')).toBe('0.00')
    expect(field('LAST')).toBe('')
  })

  it('reads rows one space shorter, and a sequence with both a removal and an add code', () => {
    const seq = h.entries.filter((e) => e.kind === 'sequence')
    expect(seq.find((e) => e.seq === '683')).toMatchObject({ add: 'TT', firstDay: 5, lastDay: 8 })
    expect(seq.find((e) => e.seq === '41012')).toMatchObject({
      rmv: 'OE',
      add: 'OT',
      removed: true,
      firstDay: 28,
      lastDay: 29,
    })
    expect(h.creditTotal).toBe(toMinutes('44.20'))
  })
})
