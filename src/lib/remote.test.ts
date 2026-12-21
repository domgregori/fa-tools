import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cachedContent, fetchContent, hash } from './remote'

const BASE = 'https://content.test/'
const ok = (body: string) => (async () => new Response(body)) as typeof fetch
const fail = (async () => {
  throw new TypeError('offline')
}) as typeof fetch
const nonEmpty = (t: string) => t.trim().length > 0

describe('content from GitHub', () => {
  beforeEach(() => {
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('uses the copy in the build first', () => {
    expect(cachedContent('a.csv', 'built')).toBe('built')
  })

  it('keeps a good download and uses it the next time', async () => {
    expect(await fetchContent('a.csv', 'built', nonEmpty, BASE, ok('new'))).toBe('new')
    expect(cachedContent('a.csv', 'built')).toBe('new')
    // The same text again: nothing to change.
    expect(await fetchContent('a.csv', 'built', nonEmpty, BASE, ok('new'))).toBeNull()
  })

  it('asks for the file at the base address', async () => {
    let asked = ''
    const get = (async (url: string) => {
      asked = url
      return new Response('x')
    }) as typeof fetch
    await fetchContent('content/contacts/contacts.csv', 'b', nonEmpty, BASE, get)
    expect(asked).toBe(BASE + 'content/contacts/contacts.csv')
  })

  it('ignores a file that cannot be read, a failed request and offline', async () => {
    expect(await fetchContent('a.csv', 'built', nonEmpty, BASE, ok('  '))).toBeNull()
    const bad = () => {
      throw new Error('bad header')
    }
    expect(await fetchContent('a.csv', 'built', bad, BASE, ok('x'))).toBeNull()
    const notFound = (async () => new Response('', { status: 404 })) as typeof fetch
    expect(await fetchContent('a.csv', 'built', nonEmpty, BASE, notFound)).toBeNull()
    expect(await fetchContent('a.csv', 'built', nonEmpty, BASE, fail)).toBeNull()
    expect(cachedContent('a.csv', 'built')).toBe('built')
  })

  it('does nothing when there is no base address (dev and unit tests)', async () => {
    expect(await fetchContent('a.csv', 'built', nonEmpty, '', ok('new'))).toBeNull()
  })

  it('does not use a download from before an app update', async () => {
    await fetchContent('a.csv', 'built v1', nonEmpty, BASE, ok('from github'))
    expect(cachedContent('a.csv', 'built v1')).toBe('from github')
    expect(cachedContent('a.csv', 'built v2')).toBe('built v2')
  })

  it('makes a different hash for different text', () => {
    expect(hash('abc')).not.toBe(hash('abd'))
    expect(hash('abc')).toBe(hash('abc'))
  })
})
