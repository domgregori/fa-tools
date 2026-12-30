import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addBookmark,
  isBookmarked,
  keepBookmarks,
  readBookmarks,
  removeBookmark,
  writeBookmarks,
} from './bookmarks'
import { readPins, unpin, writePins, type CbaPin } from './pins'

const place = (addr: string): CbaPin => ({ addr, title: 'Hours of Service', text: 'Text' })
const addrs = (list: CbaPin[]) => list.map((b) => b.addr)

describe('contract bookmarks', () => {
  beforeEach(() => {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('adds a place once, and removes it', () => {
    let list = addBookmark([], place('11'))
    list = addBookmark(list, place('11.D.1.a'))
    list = addBookmark(list, place('11'))
    expect(addrs(list)).toEqual(['11', '11.D.1.a'])
    expect(isBookmarked(list, '11')).toBe(true)
    expect(list[0].at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(addrs(removeBookmark(list, '11'))).toEqual(['11.D.1.a'])
  })

  it('starts with the places pinned before bookmarks came', () => {
    writePins([place('11'), place('25.O')])
    expect(addrs(readBookmarks())).toEqual(['11', '25.O'])
    // Saved now, so a place unpinned on Apps stays a bookmark.
    keepBookmarks()
    writePins(unpin(readPins(), '11'))
    expect(addrs(readBookmarks())).toEqual(['11', '25.O'])
  })

  it('once saved, does not follow the pins', () => {
    writePins([place('11')])
    writeBookmarks([])
    expect(readBookmarks()).toEqual([])
    keepBookmarks()
    expect(readBookmarks()).toEqual([])
  })

  it('reads only good places', () => {
    localStorage.setItem('fa-tools:cba-bookmarks', JSON.stringify([place('11'), { addr: 3 }, null]))
    expect(addrs(readBookmarks())).toEqual(['11'])
    localStorage.setItem('fa-tools:cba-bookmarks', '"text"')
    expect(readBookmarks()).toEqual([])
  })
})
