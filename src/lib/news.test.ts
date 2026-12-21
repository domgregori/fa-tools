import { describe, expect, it } from 'vitest'
import { entryToShow, hashKey, parseInline, parseNews, type NewsEntry } from './news'

const SAMPLE = `# What's New

Intro text that is not an entry.

## Breaks Calc

**New tool.** Split crew rest into 2, 3 or 4 equal breaks before arrival.

- Use arrival time zone times.
- Extra minutes go to follow-on service.

## Contract reader

The full 2024 contract is in the app, offline. See [the Contract tool](#/cba).
`

const REAL_FILE = `# What's New

Write the newest entry at the top. Each entry starts with a "## " heading. When the top entry
changes, every user sees it once in a popup.

## Breaks Calc

**New tool.** Split crew rest into 2, 3 or 4 equal breaks before arrival. Each break shows as its
own card, and the result shows on the Apps page.

- Use arrival time zone times.
- Extra minutes go to follow-on service.

## Contract reader

The full 2024 contract is in the app, offline. Tap any **CBA** reference in a tool to open that
paragraph. See [the Contract tool](#/cba).
`

describe('hashKey', () => {
  it('matches known FNV-1a 32-bit values', () => {
    expect(hashKey('')).toBe('811c9dc5')
    expect(hashKey('a')).toBe('e40c292c')
    expect(hashKey('foobar')).toBe('bf9cf968')
  })

  it('is 8 lowercase hex characters', () => {
    expect(hashKey('anything')).toMatch(/^[0-9a-f]{8}$/)
  })
})

describe('parseInline', () => {
  it('returns plain text with no markup', () => {
    expect(parseInline('plain text')).toEqual([{ kind: 'text', text: 'plain text' }])
  })

  it('parses bold spans', () => {
    expect(parseInline('Tap **CBA** now')).toEqual([
      { kind: 'text', text: 'Tap ' },
      { kind: 'bold', text: 'CBA' },
      { kind: 'text', text: ' now' },
    ])
  })

  it('parses links with allowed hrefs', () => {
    expect(parseInline('See [the Contract tool](#/cba).')).toEqual([
      { kind: 'text', text: 'See ' },
      { kind: 'link', text: 'the Contract tool', href: '#/cba' },
      { kind: 'text', text: '.' },
    ])
    expect(parseInline('[site](https://example.com)')).toEqual([
      { kind: 'link', text: 'site', href: 'https://example.com' },
    ])
    expect(parseInline('[mail](mailto:a@b.c)')).toEqual([
      { kind: 'link', text: 'mail', href: 'mailto:a@b.c' },
    ])
  })

  it('leaves disallowed link targets as plain text', () => {
    expect(parseInline('[x](javascript:alert(1))')).toEqual([
      { kind: 'text', text: '[x](javascript:alert(1))' },
    ])
    expect(parseInline('[x](http://x)')).toEqual([{ kind: 'text', text: '[x](http://x)' }])
  })

  it('keeps unclosed bold markers as plain text', () => {
    expect(parseInline('a **b')).toEqual([{ kind: 'text', text: 'a **b' }])
  })

  it('keeps HTML as plain text', () => {
    expect(parseInline('<b>x</b>')).toEqual([{ kind: 'text', text: '<b>x</b>' }])
  })
})

describe('parseNews', () => {
  it('returns [] when there are no entries', () => {
    expect(parseNews('')).toEqual([])
    expect(parseNews('# Title\n\nJust intro text.\n')).toEqual([])
  })

  it('parses entries in file order and ignores text before the first "## "', () => {
    const entries = parseNews(SAMPLE)
    expect(entries.map((entry) => entry.titleText)).toEqual(['Breaks Calc', 'Contract reader'])
    expect(entries[0].title).toEqual([{ kind: 'text', text: 'Breaks Calc' }])
  })

  it('joins paragraph lines with a space and trims them', () => {
    const entries = parseNews(`## T

first line   
  second line
`)
    expect(entries[0].blocks).toEqual([
      { kind: 'p', content: [{ kind: 'text', text: 'first line second line' }] },
    ])
  })

  it('parses "- " and "* " lists and continued items', () => {
    const entries = parseNews(`## T

- one
- two that
  continues here
* three
`)
    expect(entries[0].blocks).toEqual([
      {
        kind: 'list',
        items: [
          [{ kind: 'text', text: 'one' }],
          [{ kind: 'text', text: 'two that continues here' }],
          [{ kind: 'text', text: 'three' }],
        ],
      },
    ])
  })

  it('parses ### subheadings as their own block', () => {
    const entries = parseNews(`## T

### Notes

Body text.
`)
    expect(entries[0].blocks).toEqual([
      { kind: 'h', content: [{ kind: 'text', text: 'Notes' }] },
      { kind: 'p', content: [{ kind: 'text', text: 'Body text.' }] },
    ])
  })

  it('applies inline markup inside headings, paragraphs and list items', () => {
    const entries = parseNews(`## **Bold** title

Text with **bold**.

- item with [link](#/cba)
`)
    expect(entries[0].title).toEqual([
      { kind: 'bold', text: 'Bold' },
      { kind: 'text', text: ' title' },
    ])
    expect(entries[0].titleText).toBe('Bold title')
    expect(entries[0].blocks[0]).toEqual({
      kind: 'p',
      content: [
        { kind: 'text', text: 'Text with ' },
        { kind: 'bold', text: 'bold' },
        { kind: 'text', text: '.' },
      ],
    })
    expect(entries[0].blocks[1]).toEqual({
      kind: 'list',
      items: [
        [
          { kind: 'text', text: 'item with ' },
          { kind: 'link', text: 'link', href: '#/cba' },
        ],
      ],
    })
  })

  it('accepts CRLF line endings', () => {
    const crlf = SAMPLE.replace(/\n/g, '\r\n')
    expect(parseNews(crlf)).toEqual(parseNews(SAMPLE))
  })

  it('produces a stable key that changes when one word changes', () => {
    const first = parseNews('## T\n\nOne two three.\n')[0]
    const same = parseNews('## T\n\nOne two three.\n')[0]
    const changed = parseNews('## T\n\nOne two four.\n')[0]
    expect(first.key).toBe(same.key)
    expect(first.key).not.toBe(changed.key)
  })

  it('ignores trailing spaces in the key', () => {
    const plain = parseNews('## T\n\nOne two.\n')[0]
    const spaced = parseNews('## T  \n\nOne two.   \n\n')[0]
    expect(plain.key).toBe(spaced.key)
  })

  it('parses the real content/whats-new.md text', () => {
    const entries = parseNews(REAL_FILE)
    expect(entries).toHaveLength(2)

    const [breaks, contract] = entries
    expect(breaks.titleText).toBe('Breaks Calc')
    expect(breaks.blocks).toEqual([
      {
        kind: 'p',
        content: [
          { kind: 'bold', text: 'New tool.' },
          {
            kind: 'text',
            text: ' Split crew rest into 2, 3 or 4 equal breaks before arrival. Each break shows as its own card, and the result shows on the Apps page.',
          },
        ],
      },
      {
        kind: 'list',
        items: [
          [{ kind: 'text', text: 'Use arrival time zone times.' }],
          [{ kind: 'text', text: 'Extra minutes go to follow-on service.' }],
        ],
      },
    ])

    expect(contract.titleText).toBe('Contract reader')
    expect(contract.blocks).toEqual([
      {
        kind: 'p',
        content: [
          {
            kind: 'text',
            text: 'The full 2024 contract is in the app, offline. Tap any ',
          },
          { kind: 'bold', text: 'CBA' },
          { kind: 'text', text: ' reference in a tool to open that paragraph. See ' },
          { kind: 'link', text: 'the Contract tool', href: '#/cba' },
          { kind: 'text', text: '.' },
        ],
      },
    ])
  })
})

describe('entryToShow', () => {
  const entries: NewsEntry[] = parseNews(SAMPLE)
  const top = entries[0]

  it('returns null when there are no entries', () => {
    expect(entryToShow([], null)).toBeNull()
    expect(entryToShow([], top.key)).toBeNull()
  })

  it('does not show an entry seen before, when a notice above it is taken out', () => {
    expect(entryToShow(entries, 'removed-notice', [top.key, entries[1].key])).toBeNull()
    expect(entryToShow(entries, 'removed-notice', [entries[1].key])).toBe(top)
  })

  it('returns null when the seen key equals the top key', () => {
    expect(entryToShow(entries, top.key)).toBeNull()
  })

  it('returns the top entry when the seen key differs', () => {
    expect(entryToShow(entries, 'deadbeef')).toBe(top)
    expect(entryToShow(entries, entries[1].key)).toBe(top)
  })

  it('returns the top entry when seenKey is null', () => {
    expect(entryToShow(entries, null)).toBe(top)
  })
})
