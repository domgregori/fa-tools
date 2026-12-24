import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('dev mode taps', () => {
  beforeEach(() => {
    vi.resetModules()
    const map = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    })
  })

  it('6 quick taps turn it on, 6 more turn it off', async () => {
    const { devMode, versionTap } = await import('./dev-mode.svelte')
    expect(devMode.on).toBe(false)
    for (let i = 0; i < 5; i++) expect(versionTap(1000 + i * 300)).toBeNull()
    expect(versionTap(2500)).toBe(true)
    expect(devMode.on).toBe(true)
    expect(localStorage.getItem('fa-tools:dev-mode')).toBe('true')
    let r: boolean | null = null
    for (let i = 0; i < 6; i++) r = versionTap(5000 + i * 300)
    expect(r).toBe(false)
  })

  it('a slow tap starts the count again', async () => {
    const { devMode, versionTap } = await import('./dev-mode.svelte')
    for (let i = 0; i < 5; i++) versionTap(1000 + i * 300)
    expect(versionTap(1000 + 4 * 300 + 2000)).toBeNull()
    expect(devMode.on).toBe(false)
  })
})
