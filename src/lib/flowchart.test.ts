import { describe, expect, it } from 'vitest'
import { choicesFrom, detailBlocks, isEnd, parseFlowchart, type Flowchart } from './flowchart'

function ok(text: string): Flowchart {
  const result = parseFlowchart(text)
  if (!result.ok) throw new Error(`expected ok, got line ${result.line}: ${result.message}`)
  return result.chart
}

function fail(text: string): { line: number; message: string } {
  const result = parseFlowchart(text)
  if (result.ok) throw new Error('expected parse error')
  return { line: result.line, message: result.message }
}

const FULL_EXAMPLE = `---
title: Demo
---
flowchart TD
  A{Is the cabin ready?} -->|Yes| B([Board the passengers])
  A -->|No| C{What is missing?}
  C -->|Catering| D[Call the catering team]
  C -->|Cleaning| E[Call the cleaners]
  C -->|Something else| F[Tell the captain]
  D --> B
  E --> B
  F --> G((Done))
`

describe('parseFlowchart shapes and text', () => {
  it('reads every shape and trims the text', () => {
    const chart = ok(`flowchart TD
  A[  A box  ]
  B(  A round  )
  C([  A stadium  ])
  D((  A circle  ))
  E{  A decision  }
  F[[  A subroutine  ]]
`)
    expect(chart.nodes.get('A')).toEqual({ id: 'A', text: 'A box', shape: 'box' })
    expect(chart.nodes.get('B')).toEqual({ id: 'B', text: 'A round', shape: 'round' })
    expect(chart.nodes.get('C')).toEqual({ id: 'C', text: 'A stadium', shape: 'stadium' })
    expect(chart.nodes.get('D')).toEqual({ id: 'D', text: 'A circle', shape: 'circle' })
    expect(chart.nodes.get('E')).toEqual({ id: 'E', text: 'A decision', shape: 'decision' })
    expect(chart.nodes.get('F')).toEqual({ id: 'F', text: 'A subroutine', shape: 'subroutine' })
  })

  it('keeps brackets and parentheses inside quotes', () => {
    const chart = ok(`flowchart TD
  A["Is it 9:00 (or more)?"]
  B{"Pick one [of these]"}
`)
    expect(chart.nodes.get('A')).toEqual({
      id: 'A',
      text: 'Is it 9:00 (or more)?',
      shape: 'box',
    })
    expect(chart.nodes.get('B')).toEqual({
      id: 'B',
      text: 'Pick one [of these]',
      shape: 'decision',
    })
  })

  it('turns <br> and <br/> into newlines', () => {
    const chart = ok(`flowchart TD
  A[First line<br>Second line<br/>Third line]
`)
    expect(chart.nodes.get('A')?.text).toBe('First line\nSecond line\nThird line')
  })

  it('keeps the first text when a node is defined twice', () => {
    const chart = ok(`flowchart TD
  A[First] --> B
  A[Second]
  B(Other)
  B[Again]
`)
    expect(chart.nodes.get('A')?.text).toBe('First')
    expect(chart.nodes.get('B')?.text).toBe('Other')
  })

  it('gives a bare reference the id as text and fills in a later definition', () => {
    const chart = ok(`flowchart TD
  A --> B
  B[A real label]
`)
    expect(chart.nodes.get('A')).toEqual({ id: 'A', text: 'A', shape: 'box' })
    expect(chart.nodes.get('B')).toEqual({ id: 'B', text: 'A real label', shape: 'box' })
  })
})

describe('parseFlowchart edges', () => {
  it('reads the arrow types and the pipe label', () => {
    const chart = ok(`flowchart TD
  A -->|yes| B
  B ==> C
  C -.-> D
  D --- E
`)
    expect(chart.edges).toEqual([
      { from: 'A', to: 'B', label: 'yes' },
      { from: 'B', to: 'C', label: '' },
      { from: 'C', to: 'D', label: '' },
      { from: 'D', to: 'E', label: '' },
    ])
  })

  it('reads the inline label forms', () => {
    const chart = ok(`flowchart TD
  A -- maybe --> B
  B == sure ==> C
  C -. later .-> D
  D -->|"quoted"| E
`)
    expect(chart.edges).toEqual([
      { from: 'A', to: 'B', label: 'maybe' },
      { from: 'B', to: 'C', label: 'sure' },
      { from: 'C', to: 'D', label: 'later' },
      { from: 'D', to: 'E', label: 'quoted' },
    ])
  })

  it('reads chains left to right', () => {
    const chart = ok(`flowchart TD
  A --> B -->|x| C --> D
`)
    expect(chart.edges).toEqual([
      { from: 'A', to: 'B', label: '' },
      { from: 'B', to: 'C', label: 'x' },
      { from: 'C', to: 'D', label: '' },
    ])
  })

  it('expands & groups on both sides', () => {
    const chart = ok(`flowchart TD
  A & B --> C
  C --> D & E
`)
    expect(chart.edges).toEqual([
      { from: 'A', to: 'C', label: '' },
      { from: 'B', to: 'C', label: '' },
      { from: 'C', to: 'D', label: '' },
      { from: 'C', to: 'E', label: '' },
    ])
  })

  it('removes trailing semicolons', () => {
    const chart = ok(`flowchart TD
  A --> B;
  B --> C
`)
    expect(chart.edges).toHaveLength(2)
    expect(chart.nodes.has('B')).toBe(true)
  })

  it('creates a node for an edge to an unknown id', () => {
    const chart = ok(`flowchart TD
  A --> Ghost
`)
    expect(chart.nodes.get('Ghost')).toEqual({ id: 'Ghost', text: 'Ghost', shape: 'box' })
    expect(chart.start).toBe('A')
  })
})

describe('parseFlowchart header, front matter and ignored lines', () => {
  it('reads the title from front matter and ignores other keys', () => {
    const chart = ok(`---
title: Cabin flow
author: Someone
---
flowchart TD
  A --> B
`)
    expect(chart.title).toBe('Cabin flow')
    expect(chart.direction).toBe('TD')
  })

  it('has an empty title when there is no front matter', () => {
    expect(ok('graph LR\n  A --> B\n').title).toBe('')
  })

  it('accepts graph with every direction', () => {
    for (const direction of ['TD', 'TB', 'LR', 'RL', 'BT'] as const) {
      const chart = ok(`graph ${direction}\n  A --> B\n`)
      expect(chart.direction).toBe(direction)
    }
  })

  it('ignores comments, blank lines and styling keywords', () => {
    const chart = ok(`flowchart TD
  %% a comment
  classDef red fill:#f00;
  class A red;
  style A fill:#fff;
  linkStyle 0 stroke:#000;
  click A "https://example.com";
  subgraph one
  direction LR
  A --> B
  end
`)
    expect([...chart.nodes.keys()]).toEqual(['A', 'B'])
    expect(chart.edges).toEqual([{ from: 'A', to: 'B', label: '' }])
  })
})

describe('parseFlowchart start node', () => {
  it('uses the first node without an incoming edge', () => {
    const chart = ok(`flowchart TD
  A --> B
  B --> A
  C[Start here] --> D
`)
    expect(chart.start).toBe('C')
  })

  it('uses the first node when every node has an incoming edge', () => {
    const chart = ok(`flowchart TD
  A --> B
  B --> A
`)
    expect(chart.start).toBe('A')
  })
})

describe('parseFlowchart errors', () => {
  it('reports a missing header at the first line without front matter', () => {
    expect(fail('A --> B\n')).toEqual({
      line: 1,
      message: 'The chart must start with "flowchart TD".',
    })
  })

  it('counts the front matter lines in the header error line', () => {
    expect(fail('---\ntitle: Demo\n---\nA --> B\n')).toEqual({
      line: 4,
      message: 'The chart must start with "flowchart TD".',
    })
  })

  it('reports an unreadable line', () => {
    expect(fail('flowchart TD\n  A --> B\n  nonsense here\n')).toEqual({
      line: 3,
      message: 'Line 3: cannot read "nonsense here".',
    })
  })

  it('reports an empty chart', () => {
    expect(fail('flowchart TD\n  %% nothing here\n')).toEqual({
      line: 1,
      message: 'The chart has no nodes.',
    })
  })
})

describe('choicesFrom and isEnd', () => {
  const chart = ok(`flowchart TD
  A{Ready?} -->|Yes| B[Go]
  A --> C
  B --> C
  C --> D((Done))
`)

  it('lists outgoing edges in file order', () => {
    expect(chart.edges.map((edge) => `${edge.from}>${edge.to}`)).toEqual([
      'A>B',
      'A>C',
      'B>C',
      'C>D',
    ])
    expect(choicesFrom(chart, 'A')).toEqual([
      { label: 'Yes', to: 'B' },
      { label: 'C', to: 'C' },
    ])
    expect(choicesFrom(chart, 'B')).toEqual([{ label: 'C', to: 'C' }])
  })

  it('uses the target text when an edge has no label', () => {
    const bare = ok(`flowchart TD
  A --> B[A real label]
  A --> C
`)
    expect(choicesFrom(bare, 'A')).toEqual([
      { label: 'A real label', to: 'B' },
      { label: 'C', to: 'C' },
    ])
  })

  it('returns an empty list for an end node or an unknown id', () => {
    expect(choicesFrom(chart, 'D')).toEqual([])
    expect(choicesFrom(chart, 'missing')).toEqual([])
  })

  it('tells end nodes from others', () => {
    expect(isEnd(chart, 'D')).toBe(true)
    expect(isEnd(chart, 'A')).toBe(false)
    expect(isEnd(chart, 'C')).toBe(false)
  })
})

describe('the full example', () => {
  it('parses the demo flowchart', () => {
    const chart = ok(FULL_EXAMPLE)
    expect(chart.title).toBe('Demo')
    expect(chart.direction).toBe('TD')
    expect(chart.nodes.size).toBe(7)
    expect([...chart.nodes.keys()]).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G'])
    expect(chart.start).toBe('A')
    expect(choicesFrom(chart, 'A')).toEqual([
      { label: 'Yes', to: 'B' },
      { label: 'No', to: 'C' },
    ])
    expect(choicesFrom(chart, 'C')).toEqual([
      { label: 'Catering', to: 'D' },
      { label: 'Cleaning', to: 'E' },
      { label: 'Something else', to: 'F' },
    ])
    expect(isEnd(chart, 'G')).toBe(true)
    expect(isEnd(chart, 'A')).toBe(false)
  })
})

describe('arrows with no spaces', () => {
  it('reads A-->B, A-->|x|B, A-.->B and A==>B, and keeps ids with a dash', () => {
    const r = parseFlowchart('flowchart TD\nA-->B\nA-->|x|C\nC-.->D\nD==>my-node')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.chart.edges).toEqual([
      { from: 'A', to: 'B', label: '' },
      { from: 'A', to: 'C', label: 'x' },
      { from: 'C', to: 'D', label: '' },
      { from: 'D', to: 'my-node', label: '' },
    ])
  })
})

describe('detail and class lines', () => {
  it('joins "%% detail" lines into paragraphs and reads "class" lines', () => {
    const chart = ok(`flowchart TD
  %% detail A: First paragraph.
  A{Question?} -->|Yes| B([Paid])
  A -->|No| C([Not paid])
  %% detail B: Paid in full. CBA 10.K.1
  %%detail   B  :  Second paragraph.
  classDef paid fill:#cfc
  class B paid
  class C,A nopay
  class C final;
`)
    expect(chart.nodes.get('A')).toEqual({
      id: 'A',
      text: 'Question?',
      shape: 'decision',
      detail: 'First paragraph.',
      classes: ['nopay'],
    })
    expect(chart.nodes.get('B')?.detail).toBe('Paid in full. CBA 10.K.1\n\nSecond paragraph.')
    expect(chart.nodes.get('B')?.classes).toEqual(['paid'])
    expect(chart.nodes.get('C')?.classes).toEqual(['nopay', 'final'])
    expect(chart.nodes.get('C')?.detail).toBeUndefined()
  })

  it('keeps other comments as comments', () => {
    const chart = ok(`flowchart TD
  %% details are not here: this is a plain comment
  A --> B
`)
    expect(chart.nodes.get('A')?.detail).toBeUndefined()
    expect(chart.nodes.size).toBe(2)
  })
})

describe('detailBlocks', () => {
  it('makes a table from lines that start with "|", with group rows', () => {
    const detail = [
      'Intro text.',
      '| Rest | Hours | CBA |',
      '| At home base |',
      '| Lineholder | 11:00 | CBA 11.I |',
      '| Reserve | 12:00 | CBA 12.E.1 |',
      'After the table.',
    ].join('\n\n')
    expect(detailBlocks(detail)).toEqual([
      { kind: 'text', text: 'Intro text.' },
      {
        kind: 'table',
        header: ['Rest', 'Hours', 'CBA'],
        groups: [
          {
            title: 'At home base',
            rows: [
              ['Lineholder', '11:00', 'CBA 11.I'],
              ['Reserve', '12:00', 'CBA 12.E.1'],
            ],
          },
        ],
      },
      { kind: 'text', text: 'After the table.' },
    ])
  })

  it('keeps plain paragraphs as they are', () => {
    expect(detailBlocks('One.\n\nTwo.')).toEqual([
      { kind: 'text', text: 'One.' },
      { kind: 'text', text: 'Two.' },
    ])
  })
})
