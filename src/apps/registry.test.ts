import { describe, expect, it } from 'vitest'
import { findApp, iconStyle, orderByFavorites, searchApps } from './registry'
import type { ToolApp } from './registry'

function fixture(id: string, name: string, description: string, tags: string[]): ToolApp {
  return {
    id,
    name,
    description,
    tags,
    glyph: 'stopwatch',
    color: 'orange',
  }
}

const list: ToolApp[] = [
  fixture('a', 'Alpha Timer', 'Counts minutes for the flight', ['time', 'clock']),
  fixture('b', 'Bravo Door', 'Door close helper', ['legal', 'duty']),
  fixture('c', 'Charlie Notes', 'Quick notes', ['text']),
]

describe('searchApps', () => {
  it('returns the whole list for an empty or whitespace query', () => {
    expect(searchApps('', list)).toEqual(list)
    expect(searchApps('   ', list)).toEqual(list)
  })

  it('matches case-insensitively', () => {
    expect(searchApps('ALPHA', list)).toEqual([list[0]])
    expect(searchApps('BRAVO door', list)).toEqual([list[1]])
  })

  it('matches by name, by description and by tag', () => {
    expect(searchApps('timer', list)).toEqual([list[0]])
    expect(searchApps('helper', list)).toEqual([list[1]])
    expect(searchApps('clock', list)).toEqual([list[0]])
    expect(searchApps('legal', list)).toEqual([list[1]])
  })

  it('requires every word to match', () => {
    expect(searchApps('door alpha', list)).toEqual([])
    expect(searchApps('door duty', list)).toEqual([list[1]])
  })

  it('ignores extra spaces between words', () => {
    expect(searchApps('  door    duty  ', list)).toEqual([list[1]])
  })

  it('searches only the given custom list', () => {
    expect(searchApps('duty', list)).toEqual([list[1]])
    expect(searchApps('dutyday', list)).toEqual([])
    expect(searchApps('alpha', list)).toEqual([list[0]])
  })
})

describe('orderByFavorites', () => {
  it('puts the tools marked last at the end, never as favorites', () => {
    const last = { ...fixture('z', 'Zulu Share', 'Share', []), last: true }
    const withLast = [last, ...list]
    expect(orderByFavorites(withLast, []).map((a) => a.id)).toEqual(['a', 'b', 'c', 'z'])
    expect(orderByFavorites(withLast, ['z', 'c']).map((a) => a.id)).toEqual(['c', 'a', 'b', 'z'])
  })

  it('keeps the list order when there are no favorites', () => {
    expect(orderByFavorites(list, [])).toEqual(list)
  })

  it('puts favorites first in the order of the favorites array', () => {
    const result = orderByFavorites(list, ['c', 'a'])
    expect(result.map((app) => app.id)).toEqual(['c', 'a', 'b'])
  })

  it('ignores unknown favorite ids', () => {
    const result = orderByFavorites(list, ['nope', 'b', 'missing'])
    expect(result.map((app) => app.id)).toEqual(['b', 'a', 'c'])
  })

  it('does not include an item twice', () => {
    const result = orderByFavorites(list, ['b', 'a'])
    expect(result.map((app) => app.id)).toEqual(['b', 'a', 'c'])
    expect(new Set(result.map((app) => app.id)).size).toBe(result.length)
  })
})

describe('findApp', () => {
  it("finds 'dutyday' in the real apps list", () => {
    expect(findApp('dutyday')).toBeDefined()
    expect(findApp('dutyday')?.id).toBe('dutyday')
  })

  it('returns undefined for an unknown id', () => {
    expect(findApp('does-not-exist')).toBeUndefined()
  })
})

describe('iconStyle', () => {
  it("returns the gradient stops for 'orange'", () => {
    expect(iconStyle('orange')).toBe('--c1:#ffb340;--c2:#f07f00')
  })
})

describe('Breaks Calc tags', () => {
  it('is found by "ipd", in any letter case', () => {
    expect(searchApps('ipd').map((a) => a.id)).toContain('breaks')
    expect(searchApps('IPD').map((a) => a.id)).toContain('breaks')
  })
})
