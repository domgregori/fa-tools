import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearAllData,
  applyAppearance,
  hideAnswer,
  readAnswers,
  readJSON,
  saveAnswer,
  visibleAnswers,
  writeJSON,
  type LastAnswer,
} from './storage'

function createStorage() {
  const map = new Map<string, string>()
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
    clear: () => {
      map.clear()
    },
    get length() {
      return map.size
    },
    key: (i: number) => [...map.keys()][i] ?? null,
  }
  return { map, storage }
}

let map: Map<string, string>

beforeEach(() => {
  const created = createStorage()
  map = created.map
  vi.stubGlobal('localStorage', created.storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readJSON', () => {
  it('returns the fallback for a missing key', () => {
    expect(readJSON('missing', 'fallback')).toBe('fallback')
    expect(map.has('fa-tools:missing')).toBe(false)
  })

  it('returns the parsed value written with writeJSON', () => {
    const value = { count: 2, items: ['a', 'b'] }
    writeJSON('roundtrip', value)
    expect(readJSON('roundtrip', null)).toEqual(value)
  })

  it('stores keys with the fa-tools prefix', () => {
    writeJSON('prefixed', { ok: true })
    expect(map.has('fa-tools:prefixed')).toBe(true)
    expect(map.has('prefixed')).toBe(false)
    expect(map.get('fa-tools:prefixed')).toBe('{"ok":true}')
  })

  it('returns the fallback when the stored text is not valid JSON', () => {
    map.set('fa-tools:broken', '{not json')
    expect(readJSON('broken', 42)).toBe(42)
  })

  it('returns the fallback when getItem throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage blocked')
      },
    })
    expect(readJSON('blocked', 'fallback')).toBe('fallback')
  })
})

describe('writeJSON', () => {
  it('does not throw when setItem throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded')
      },
      removeItem: () => {},
      clear: () => {},
    })
    expect(() => writeJSON('full', { a: 1 })).not.toThrow()
  })
})

describe('applyAppearance', () => {
  let dataset: Record<string, string>

  beforeEach(() => {
    dataset = {}
    vi.stubGlobal('document', { documentElement: { dataset } })
  })

  it("sets dataset.theme to 'dark'", () => {
    applyAppearance('dark')
    expect(dataset.theme).toBe('dark')
  })

  it("sets dataset.theme to 'light'", () => {
    applyAppearance('light')
    expect(dataset.theme).toBe('light')
  })

  it("removes the theme key for 'system'", () => {
    applyAppearance('dark')
    expect(dataset.theme).toBe('dark')
    applyAppearance('system')
    expect('theme' in dataset).toBe(false)
  })
})

function answer(appId: string, at: string): LastAnswer {
  return { appId, label: 'Door closed by', value: '17:35', note: '', state: 'info', at }
}

describe('answers', () => {
  it('is empty with no data', () => {
    expect(readAnswers()).toEqual({})
  })

  it('moves the old single answer to the per-tool store once', () => {
    writeJSON('last-answer', answer('dutyday', '2026-01-01T00:00:00Z'))
    expect(readAnswers()).toEqual({ dutyday: answer('dutyday', '2026-01-01T00:00:00Z') })
    expect(JSON.parse(map.get('fa-tools:answers') ?? '{}').dutyday.appId).toBe('dutyday')
  })

  it('hides an answer until the same tool saves a new one', () => {
    saveAnswer(answer('dutyday', '2026-01-01T00:00:00Z'))
    hideAnswer('dutyday')
    expect(visibleAnswers(readAnswers())).toEqual([])
    expect(readAnswers().dutyday.hidden).toBe(true)

    saveAnswer(answer('dutyday', '2026-01-02T00:00:00Z'))
    expect(visibleAnswers(readAnswers()).map((a) => a.at)).toEqual(['2026-01-02T00:00:00Z'])
  })

  it('keeps one answer per tool, newest first; hiding one leaves the others', () => {
    saveAnswer(answer('dutyday', '2026-01-01T00:00:00Z'))
    saveAnswer(answer('other', '2026-01-03T00:00:00Z'))
    saveAnswer(answer('dutyday', '2026-01-02T00:00:00Z'))
    expect(visibleAnswers(readAnswers()).map((a) => a.appId)).toEqual(['other', 'dutyday'])

    hideAnswer('other')
    expect(visibleAnswers(readAnswers()).map((a) => a.appId)).toEqual(['dutyday'])
  })

  it('ignores hiding a tool with no answer', () => {
    hideAnswer('nothing')
    expect(readAnswers()).toEqual({})
  })
})

describe('clearAllData', () => {
  it("deletes every key of the app, and no other site's key", () => {
    writeJSON('favorites', ['rap'])
    writeJSON('home-base', 'DFW')
    localStorage.setItem('other-site', 'keep')
    clearAllData()
    expect([...map.keys()]).toEqual(['other-site'])
  })
})
