import { describe, expect, it } from 'vitest'
import { moveKey, orderCards } from './cards'

describe('card order on Apps', () => {
  it('keeps the saved order and puts new cards on top', () => {
    expect(orderCards(['a', 'b', 'c'], [])).toEqual(['a', 'b', 'c'])
    expect(orderCards(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b'])
    expect(orderCards(['a', 'b', 'c', 'new'], ['c', 'a', 'b'])).toEqual(['new', 'c', 'a', 'b'])
  })

  it('leaves out saved cards that are gone (hidden or unpinned)', () => {
    expect(orderCards(['a', 'c'], ['c', 'b', 'a'])).toEqual(['c', 'a'])
  })

  it('moves a card up and down, and not past the ends', () => {
    const keys = ['A', 'B', 'C']
    expect(moveKey(keys, 'C', -1)).toEqual(['A', 'C', 'B'])
    expect(moveKey(keys, 'A', 1)).toEqual(['B', 'A', 'C'])
    expect(moveKey(keys, 'A', -1)).toBe(keys)
    expect(moveKey(keys, 'C', 1)).toBe(keys)
    expect(moveKey(keys, 'X', 1)).toBe(keys)
  })
})
