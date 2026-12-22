import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HOME_BASE_KEY, isHomeBase, readHomeBase, writeHomeBase } from './home-base'

describe('home base', () => {
  beforeEach(() => {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
      removeItem: (key: string) => void map.delete(key),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('keeps only a 3-letter code in capitals', () => {
    expect(isHomeBase('DFW')).toBe(true)
    expect(isHomeBase('')).toBe(true)
    expect(isHomeBase('dfw')).toBe(false)
    expect(isHomeBase('DFWX')).toBe(false)
    expect(isHomeBase(3)).toBe(false)
  })

  it('reads what was written, and not a bad value', () => {
    expect(readHomeBase()).toBe('')
    writeHomeBase('CLT')
    expect(readHomeBase()).toBe('CLT')
    writeHomeBase('C1T')
    expect(readHomeBase()).toBe('')
    localStorage.setItem(HOME_BASE_KEY, JSON.stringify('lax'))
    expect(readHomeBase()).toBe('')
  })
})
