import { describe, expect, it } from 'vitest'
import {
  parseSection,
  REF_PATTERN,
  resolveRef,
  highlightParts,
  searchSections,
  parseRegexQuery,
  sectionOrder,
  splitRefs,
  type CbaSection,
} from './format'

const HEADER = `---
id: "11"
title: Hours of Service
source: "2024 CBA, printed pages 11-1"
updated: 2024-12-17
changes: []
---
`

function parseBody(body: string, front = HEADER): CbaSection {
  return parseSection(front + body)
}

describe('parseSection front matter', () => {
  it('parses without changes', () => {
    const section = parseSection(HEADER)
    expect(section.id).toBe('11')
    expect(section.title).toBe('Hours of Service')
    expect(section.source).toBe('2024 CBA, printed pages 11-1')
    expect(section.updated).toBe('2024-12-17')
    expect(section.changes).toEqual([])
    expect(section.blocks).toEqual([])
  })

  it('parses a changes list and removes optional quotes', () => {
    const section = parseSection(`---
id: "L3"
title: 'A321T Premium Pay'
source: 2024 CBA
updated: "2026-03-01"
changes:
  - "2026-03-01: LOA 26-01 changed F.1"
  - '2026-04-01: Changed G.2'
---

Body text.
`)
    expect(section.id).toBe('L3')
    expect(section.title).toBe('A321T Premium Pay')
    expect(section.source).toBe('2024 CBA')
    expect(section.updated).toBe('2026-03-01')
    expect(section.changes).toEqual([
      '2026-03-01: LOA 26-01 changed F.1',
      '2026-04-01: Changed G.2',
    ])
    expect(section.blocks).toHaveLength(1)
    expect(section.blocks[0].text).toBe('Body text.')
  })

  it('parses an inline changes list', () => {
    const section = parseSection(`---
id: "1"
title: T
updated: 2024-12-17
changes: ["one", "two"]
---
`)
    expect(section.changes).toEqual(['one', 'two'])
  })

  it('throws an Error naming a missing key', () => {
    expect(() =>
      parseSection(`---
title: T
updated: 2024-12-17
---
`),
    ).toThrow(/id/)
    expect(() =>
      parseSection(`---
id: "1"
updated: 2024-12-17
---
`),
    ).toThrow(/title/)
    expect(() =>
      parseSection(`---
id: "1"
title: T
---
`),
    ).toThrow(/updated/)
  })
})

describe('parseSection labels and addresses', () => {
  it('parses labels at all four levels and their ids', () => {
    const section = parseBody(`Section level text.

A. First letter

1. First number

a. First small

i. First roman

b. Second small

ii. Second roman

B. Second letter
`)
    const blocks = section.blocks
    expect(blocks[0]).toEqual({
      kind: 'para',
      owner: '',
      level: 0,
      text: 'Section level text.',
    })
    expect(blocks[1]).toMatchObject({ id: '11.A', label: 'A', owner: '11.A', level: 1 })
    expect(blocks[2]).toMatchObject({
      id: '11.A.1',
      label: '1',
      owner: '11.A.1',
      level: 2,
    })
    expect(blocks[3]).toMatchObject({
      id: '11.A.1.a',
      label: 'a',
      owner: '11.A.1.a',
      level: 3,
    })
    expect(blocks[4]).toMatchObject({
      id: '11.A.1.a.i',
      label: 'i',
      owner: '11.A.1.a.i',
      level: 4,
    })
    // A new level-3 label closes the level-4 label.
    expect(blocks[5]).toMatchObject({
      id: '11.A.1.b',
      label: 'b',
      owner: '11.A.1.b',
      level: 3,
    })
    expect(blocks[6]).toMatchObject({
      id: '11.A.1.b.ii',
      label: 'ii',
      owner: '11.A.1.b.ii',
      level: 4,
    })
    // A new level-1 label closes everything deeper.
    expect(blocks[7]).toMatchObject({ id: '11.B', label: 'B', owner: '11.B', level: 1 })
    expect(blocks).toHaveLength(8)
  })

  it('closes a level-2 label and every open label deeper', () => {
    const section = parseBody(`A. Letter

1. Number one

a. Small a

i. Roman i

2. Number two

a. New small a
`)
    expect(section.blocks.map((block) => block.id)).toEqual([
      '11.A',
      '11.A.1',
      '11.A.1.a',
      '11.A.1.a.i',
      '11.A.2',
      '11.A.2.a',
    ])
  })

  it('treats i after h as a letter', () => {
    const section = parseBody(`A. Letter

1. Number

h. Letter h

i. Letter i
`)
    expect(section.blocks[2]).toMatchObject({ label: 'h', level: 3, id: '11.A.1.h' })
    expect(section.blocks[3]).toMatchObject({ label: 'i', level: 3, id: '11.A.1.i' })
  })

  it('treats i after a as a roman numeral', () => {
    const section = parseBody(`A. Letter

1. Number

a. Letter a

i. Roman i
`)
    expect(section.blocks[2]).toMatchObject({ label: 'a', level: 3, id: '11.A.1.a' })
    expect(section.blocks[3]).toMatchObject({ label: 'i', level: 4, id: '11.A.1.a.i' })
  })

  it('treats v after iv as a roman numeral', () => {
    const section = parseBody(`A. Letter

1. Number

b. Letter b

iv. Roman four

v. Roman five
`)
    expect(section.blocks[3]).toMatchObject({ label: 'iv', level: 4, id: '11.A.1.b.iv' })
    expect(section.blocks[4]).toMatchObject({ label: 'v', level: 4, id: '11.A.1.b.v' })
  })

  it('treats v after u as a letter', () => {
    const section = parseBody(`A. Letter

1. Number

u. Letter u

v. Letter v
`)
    expect(section.blocks[2]).toMatchObject({ label: 'u', level: 3, id: '11.A.1.u' })
    expect(section.blocks[3]).toMatchObject({ label: 'v', level: 3, id: '11.A.1.v' })
  })

  it('treats x after ix as a roman numeral but not otherwise', () => {
    const roman = parseBody(`A. Letter

1. Number

b. Letter b

ix. Roman nine

x. Roman ten
`)
    expect(roman.blocks[3]).toMatchObject({ label: 'ix', level: 4, id: '11.A.1.b.ix' })
    expect(roman.blocks[4]).toMatchObject({ label: 'x', level: 4, id: '11.A.1.b.x' })

    const letter = parseBody(`A. Letter

1. Number

b. Letter b

w. Letter w

x. Letter x
`)
    expect(letter.blocks[3]).toMatchObject({ label: 'w', level: 3, id: '11.A.1.w' })
    expect(letter.blocks[4]).toMatchObject({ label: 'x', level: 3, id: '11.A.1.x' })
  })

  it('gives plain paragraphs the owner of the nearest open label', () => {
    const section = parseBody(`A. Letter A

1. Number one

Plain under one.

a. Small a

Plain under small a.

B. Letter B

Plain under B.
`)
    const plain = section.blocks.filter((block) => block.kind === 'para' && !block.label)
    expect(plain).toEqual([
      { kind: 'para', owner: '11.A.1', level: 2, text: 'Plain under one.' },
      { kind: 'para', owner: '11.A.1.a', level: 3, text: 'Plain under small a.' },
      { kind: 'para', owner: '11.B', level: 1, text: 'Plain under B.' },
    ])
  })

  it('does not treat a parenthesized number as a label', () => {
    const section = parseBody(`A. Limits

(30) minutes is the minimum.
`)
    expect(section.blocks[0]).toMatchObject({ id: '11.A', level: 1, text: 'Limits' })
    expect(section.blocks[1]).toEqual({
      kind: 'para',
      owner: '11.A',
      level: 1,
      text: '(30) minutes is the minimum.',
    })
  })

  it('joins paragraph lines with a space and joins hyphenated line ends', () => {
    const section = parseBody(`A. Benefit-
eligible employees shall receive coverage.
  Over two lines.  
`)
    expect(section.blocks).toHaveLength(1)
    expect(section.blocks[0].text).toBe(
      'Benefit-eligible employees shall receive coverage. Over two lines.',
    )
  })
})

describe('parseSection tables and pre blocks', () => {
  it('parses a table without handBuilt', () => {
    const section = parseBody(`A. Limits

\`\`\`table
| Type | Limit |
| --- | --- |
| MR | 17:00 |
| LR | 18:00 |
\`\`\`
`)
    const table = section.blocks[1]
    expect(table).toEqual({
      kind: 'table',
      owner: '11.A',
      level: 1,
      text: '',
      header: ['Type', 'Limit'],
      rows: [
        ['MR', '17:00'],
        ['LR', '18:00'],
      ],
    })
    expect(table.handBuilt).toBeUndefined()
  })

  it('marks a table handBuilt when the comment is on the line before the fence', () => {
    const section = parseBody(`A. Limits

<!-- hand-built -->
\`\`\`table
| Trip | Max |
|---|---|
| Domestic | 15:00 |
\`\`\`
`)
    expect(section.blocks[1]).toMatchObject({
      kind: 'table',
      owner: '11.A',
      level: 1,
      header: ['Trip', 'Max'],
      rows: [['Domestic', '15:00']],
      handBuilt: true,
    })
  })

  it('allows empty lines inside a table fence', () => {
    const section = parseBody(`A. Limits

\`\`\`table
| Type | Limit |

| --- | --- |

| MR | 17:00 |
\`\`\`
`)
    expect(section.blocks[1]).toMatchObject({
      kind: 'table',
      header: ['Type', 'Limit'],
      rows: [['MR', '17:00']],
    })
  })

  it('parses a pre block with its spaces and empty lines inside', () => {
    const section = parseBody(`A. Chart

\`\`\`text
  Time   Limit
  05:00  15:00

  17:00  13:00
\`\`\`

After the chart.
`)
    expect(section.blocks).toHaveLength(3)
    expect(section.blocks[1]).toEqual({
      kind: 'pre',
      owner: '11.A',
      level: 1,
      text: '  Time   Limit\n  05:00  15:00\n\n  17:00  13:00',
    })
    expect(section.blocks[2]).toMatchObject({
      kind: 'para',
      owner: '11.A',
      level: 1,
      text: 'After the chart.',
    })
  })

  it('assigns section-level tables and pre blocks owner "" and level 0', () => {
    const section = parseBody(`\`\`\`table
| A | B |
|---|---|
| 1 | 2 |
\`\`\`

\`\`\`text
chart
\`\`\`
`)
    expect(section.blocks[0]).toMatchObject({ kind: 'table', owner: '', level: 0 })
    expect(section.blocks[1]).toMatchObject({ kind: 'pre', owner: '', level: 0, text: 'chart' })
  })
})

describe('sectionOrder', () => {
  it('orders sections and letters of agreement', () => {
    expect(sectionOrder('1')).toBe(1)
    expect(sectionOrder('11')).toBe(11)
    expect(sectionOrder('40')).toBe(40)
    expect(sectionOrder('L1')).toBe(101)
    expect(sectionOrder('L10')).toBe(110)
  })
})

const SECTION_11 = parseSection(`---
id: "11"
title: Hours of Service
source: src
updated: 2024-12-17
changes: []
---

A. Duty limits

1. Domestic

F. Domestic duty period

1. Limits

Duty period limits apply.

E. Turn

Note text.

B. Other
`)

const SECTION_14 = parseSection(`---
id: "14"
title: International
source: src
updated: 2024-12-17
changes: []
---

D. International duty

1. Mid-range

2. Long-range

b. Extended
`)

const SECTION_L3 = parseSection(`---
id: "L3"
title: A321T Premium Pay
source: src
updated: 2024-12-17
changes: []
---

A. Pay
`)

describe('resolveRef', () => {
  const sections = [SECTION_11, SECTION_14, SECTION_L3]

  it('finds an exact address', () => {
    const hit = resolveRef(sections, '11.E')
    expect(hit?.section.id).toBe('11')
    expect(hit?.id).toBe('11.E')
  })

  it('falls back to the deepest existing parent', () => {
    const hit = resolveRef(sections, '14.D.1.b')
    expect(hit?.section.id).toBe('14')
    expect(hit?.id).toBe('14.D.1')
  })

  it('finds a lettered paragraph and a numbered paragraph', () => {
    expect(resolveRef(sections, '14.D.2.b')?.id).toBe('14.D.2.b')
    expect(resolveRef(sections, '11.F.1')?.id).toBe('11.F.1')
  })

  it('returns the section for a section id alone', () => {
    expect(resolveRef(sections, '11')).toEqual({ section: SECTION_11, id: '11' })
    expect(resolveRef(sections, 'L3')).toEqual({ section: SECTION_L3, id: 'L3' })
  })

  it('returns the section when no paragraph address exists', () => {
    expect(resolveRef(sections, '11.Z.9')?.id).toBe('11')
  })

  it('returns null for an unknown section', () => {
    expect(resolveRef(sections, '99')).toBeNull()
    expect(resolveRef(sections, 'L9')).toBeNull()
    expect(resolveRef(sections, '')).toBeNull()
  })
})

describe('REF_PATTERN and splitRefs', () => {
  it('finds every reference in UI text', () => {
    const text =
      'CBA 11.F.1, sign-in 0500–1659 HBT; (CBA 14.D.2.b); CBA 11.E (note); CBA 11.N.4; CBA 14.E.'
    const matches = Array.from(text.matchAll(REF_PATTERN), (match) => match[1])
    expect(matches).toEqual(['11.F.1', '14.D.2.b', '11.E', '11.N.4', '14.E'])
  })

  it('does not swallow the final period of a sentence', () => {
    const matches = Array.from('see CBA 14.E.'.matchAll(REF_PATTERN), (match) => match[0])
    expect(matches).toEqual(['CBA 14.E'])
  })

  it('splits UI text into plain and reference parts', () => {
    expect(splitRefs('CBA 11.F.1, sign-in 0500–1659 HBT')).toEqual([
      { text: 'CBA 11.F.1', ref: '11.F.1' },
      { text: ', sign-in 0500–1659 HBT' },
    ])
    expect(splitRefs('(CBA 14.D.2.b)')).toEqual([
      { text: '(' },
      { text: 'CBA 14.D.2.b', ref: '14.D.2.b' },
      { text: ')' },
    ])
    expect(splitRefs('CBA 11.E (note)')).toEqual([
      { text: 'CBA 11.E', ref: '11.E' },
      { text: ' (note)' },
    ])
    expect(splitRefs('CBA 11.N.4')).toEqual([{ text: 'CBA 11.N.4', ref: '11.N.4' }])
    expect(splitRefs('see CBA 14.E.')).toEqual([
      { text: 'see ' },
      { text: 'CBA 14.E', ref: '14.E' },
      { text: '.' },
    ])
  })

  it('returns plain text untouched when there is no reference', () => {
    expect(splitRefs('No reference here.')).toEqual([{ text: 'No reference here.' }])
  })
})

describe('searchSections', () => {
  const longPrefix = 'alpha '.repeat(30).trim()
  const longSuffix = 'omega '.repeat(30).trim()
  const SEARCH_11 = parseSection(`---
id: "11"
title: Hours of Service
source: src
updated: 2024-12-17
changes: []
---

Welcome to the contract.

A. Duty period
Duty period limits apply here.

Fatigue rules apply here.

\`\`\`table
| Band | Limit |
| --- | --- |
| Morning | 15 hours |
| Evening | 13 hours |
\`\`\`

B. Long text
${longPrefix} needle target word ${longSuffix}
`)

  const SEARCH_14 = parseSection(`---
id: "14"
title: International
source: src
updated: 2024-12-17
changes: []
---

A. International
Duty period limits for international trips.
`)

  it('returns [] for an empty query', () => {
    expect(searchSections([SEARCH_11, SEARCH_14], '')).toEqual([])
    expect(searchSections([SEARCH_11, SEARCH_14], '   ')).toEqual([])
  })

  it('searches case-insensitively and requires every word', () => {
    const results = searchSections([SEARCH_11, SEARCH_14], 'DUTY LIMITS')
    expect(results.map((result) => result.id)).toEqual(['11.A', '14.A'])
    expect(
      results.every((result) => result.section.id !== '11' || result.block.id === '11.A'),
    ).toBe(true)
  })

  it('orders by section order, then block order', () => {
    const results = searchSections([SEARCH_14, SEARCH_11], 'duty limits')
    expect(results.map((result) => result.id)).toEqual(['11.A', '14.A'])
  })

  it('uses the section id for section-level text and the owner for plain paragraphs', () => {
    const sectionLevel = searchSections([SEARCH_11], 'welcome')
    expect(sectionLevel).toHaveLength(1)
    expect(sectionLevel[0].id).toBe('11')
    expect(sectionLevel[0].block.owner).toBe('')

    const plain = searchSections([SEARCH_11], 'fatigue')
    expect(plain).toHaveLength(1)
    expect(plain[0].id).toBe('11.A')
    expect(plain[0].block.id).toBeUndefined()
  })

  it('searches table cells and uses the table owner as id', () => {
    const results = searchSections([SEARCH_11], 'evening 13')
    expect(results).toHaveLength(1)
    expect(results[0].block.kind).toBe('table')
    expect(results[0].id).toBe('11.A')
    expect(results[0].snippet).toContain('Evening')

    const acrossCells = searchSections([SEARCH_11], 'band 15')
    expect(acrossCells).toHaveLength(1)
    expect(acrossCells[0].snippet).toContain('Band')
  })

  it('respects the limit', () => {
    expect(searchSections([SEARCH_11, SEARCH_14], 'duty limits', 1)).toHaveLength(1)
    expect(searchSections([SEARCH_11, SEARCH_14], 'duty limits', 0)).toEqual([])
  })

  it('makes a snippet of up to 140 characters with ellipses at cut ends', () => {
    const results = searchSections([SEARCH_11], 'needle')
    expect(results).toHaveLength(1)
    const snippet = results[0].snippet
    expect(snippet.length).toBeLessThanOrEqual(140)
    expect(snippet.startsWith('…')).toBe(true)
    expect(snippet.endsWith('…')).toBe(true)
    expect(snippet).toContain('needle target word')
  })

  it('cuts only the end that is outside the 140-character window', () => {
    const startText = parseSection(`---
id: "2"
title: Start
updated: 2024-12-17
---
start ${'word '.repeat(40)}
`)
    const start = searchSections([startText], 'start')[0].snippet
    expect(start.length).toBeLessThanOrEqual(140)
    expect(start.startsWith('…')).toBe(false)
    expect(start.endsWith('…')).toBe(true)

    const endText = parseSection(`---
id: "3"
title: End
updated: 2024-12-17
---
${'word '.repeat(40)} finish
`)
    const end = searchSections([endText], 'finish')[0].snippet
    expect(end.length).toBeLessThanOrEqual(140)
    expect(end.startsWith('…')).toBe(true)
    expect(end.endsWith('…')).toBe(false)
  })

  it('returns short text whole without ellipses', () => {
    const results = searchSections([SEARCH_11], 'welcome')
    expect(results[0].snippet).toBe('Welcome to the contract.')
  })

  it('returns [] when no word matches', () => {
    expect(searchSections([SEARCH_11, SEARCH_14], 'needle limits')).toEqual([])
  })
})

describe('regex search (/r)', () => {
  const sec = parseSection(`---
id: "11"
title: Hours of Service
updated: 2024-12-17
changes: []
---
F. ON-DUTY LIMITS

1. A Flight Attendant with a sign-in between 0500 and 1659 HBT may be scheduled up to 15:00.

2. Between 1700 and 2259 the limit is 13:00.
`)

  it('parses the /r prefix', () => {
    expect(parseRegexQuery('duty limit')).toBeUndefined()
    expect(parseRegexQuery('/r 1[0-9]:00')?.source).toBe('1[0-9]:00')
    expect(parseRegexQuery('  /r   a|b ')?.source).toBe('a|b')
    expect(parseRegexQuery('/r')).toBeNull()
    expect(parseRegexQuery('/r   ')).toBeNull()
    expect(parseRegexQuery('/r (unclosed')).toBeNull()
    expect(parseRegexQuery('/rx')).toBeUndefined()
  })

  it('matches with a case-insensitive pattern and sets the snippet around the match', () => {
    const hits = searchSections([sec], '/r \\b1[35]:00\\b')
    expect(hits.map((h) => h.id)).toEqual(['11.F.1', '11.F.2'])
    expect(searchSections([sec], '/r sign-in between \\d{4}').map((h) => h.id)).toEqual(['11.F.1'])
    expect(searchSections([sec], '/r on-duty LIMITS').map((h) => h.id)).toEqual(['11.F'])
  })

  it('returns nothing for an invalid or empty pattern', () => {
    expect(searchSections([sec], '/r (')).toEqual([])
    expect(searchSections([sec], '/r')).toEqual([])
  })

  it('treats "/r" inside a normal query as words', () => {
    expect(searchSections([sec], 'limit /r')).toEqual([])
  })
})

describe('nested numbered lists', () => {
  it('numbers a list that restarts at 1 inside a lettered paragraph under that paragraph', () => {
    const sec = parseSection(`---
id: "10"
title: Scheduling
updated: 2024-12-17
changes: []
---
D. PBS

13. Bidding

d. At a minimum, options shall include the following:

PBS LINEHOLDER PROPERTIES

1. Days Off [Date]

Flight Attendant may bid for a day off.

2. Minimum Days Off

14. Pairing Type

*Note: a note.

14. Infeasible Solutions

a. If, during the actual PBS run, …
`)
    const ids = sec.blocks.map((b) => b.id ?? `(${b.owner})`)
    expect(ids).toEqual([
      '10.D',
      '10.D.13',
      '10.D.13.d',
      '(10.D.13.d)',
      '10.D.13.d.1',
      '(10.D.13.d.1)',
      '10.D.13.d.2',
      '10.D.14',
      '(10.D.14)',
      '10.D.14',
      '10.D.14.a',
    ])
  })
})

describe('doubled letter labels', () => {
  it('reads AA., HH. and AAA. as level 1', () => {
    const sec = parseSection(`---
id: "2"
title: Definitions
updated: 2024-12-17
changes: []
---
Z. “Line” means a line.

1. First item.

JJ. “Open Time” shall include the following:

1. All known trip sequences.

AAA. “Last” means last.
`)
    expect(sec.blocks.map((b) => b.id)).toEqual(['2.Z', '2.Z.1', '2.JJ', '2.JJ.1', '2.AAA'])
  })
})

describe('highlightParts', () => {
  const marks = (text: string, q: string) =>
    highlightParts(text, q)
      .filter((p) => p.hit)
      .map((p) => p.text)

  it('marks each place of each word, case not counted', () => {
    expect(marks('Reserve rest. The reserve has REST.', 'reserve rest')).toEqual([
      'Reserve',
      'rest',
      'reserve',
      'REST',
    ])
    expect(
      highlightParts('a Rest b', 'rest')
        .map((p) => p.text)
        .join(''),
    ).toBe('a Rest b')
  })

  it('joins matches that overlap', () => {
    expect(marks('layover', 'lay layo')).toEqual(['layo'])
  })

  it('marks a /r pattern, and nothing for a bad pattern', () => {
    expect(marks('12.E.1 and 12.E.4', '/r 12\\.E\\.\\d')).toEqual(['12.E.1', '12.E.4'])
    expect(highlightParts('text', '/r (')).toEqual([{ text: 'text', hit: false }])
  })
})
