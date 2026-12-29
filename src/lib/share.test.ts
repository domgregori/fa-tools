import { describe, expect, it, vi } from 'vitest'
import { appUrl, qrPath, shareLink, toolUrl } from './share'

describe('appUrl', () => {
  it('joins the origin and the base path', () => {
    expect(appUrl('https://example.github.io', '/fa-tools/')).toBe(
      'https://example.github.io/fa-tools/',
    )
  })
})

describe('toolUrl', () => {
  it('links to Apps with the tool marked', () => {
    expect(toolUrl('https://example.github.io', '/fa-tools/', 'pay-rate')).toBe(
      'https://example.github.io/fa-tools/#/showapp/pay-rate',
    )
  })
})

describe('qrPath', () => {
  it('makes a square code with dark modules', () => {
    const { size, d } = qrPath('https://example.github.io/fa-tools/')
    expect(size).toBeGreaterThanOrEqual(21)
    expect(d).toMatch(/^M\d+ \d+h1v1h-1z/)
  })

  it('draws the three finder squares (top-left module is dark)', () => {
    const { size, d } = qrPath('x')
    expect(d).toContain('M0 0h1v1h-1z')
    expect(d).toContain(`M${size - 1} 0h1v1h-1z`)
    expect(d).toContain(`M0 ${size - 1}h1v1h-1z`)
  })
})

describe('shareLink', () => {
  const url = 'https://example.github.io/fa-tools/'

  it('uses the share sheet when there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    await expect(shareLink({ share }, url)).resolves.toBe('shared')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url, title: 'FA Tools' }))
  })

  it('reports a closed share sheet as cancelled, not as an error', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'))
    const writeText = vi.fn()
    const clipboard = { writeText } as unknown as Clipboard
    await expect(shareLink({ share, clipboard }, url)).resolves.toBe('cancelled')
    expect(writeText).not.toHaveBeenCalled()
  })

  it('copies the link when share fails for another reason', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError'))
    const writeText = vi.fn().mockResolvedValue(undefined)
    const clipboard = { writeText } as unknown as Clipboard
    await expect(shareLink({ share, clipboard }, url)).resolves.toBe('copied')
    expect(writeText).toHaveBeenCalledWith(url)
  })

  it('copies the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const clipboard = { writeText } as unknown as Clipboard
    await expect(shareLink({ clipboard }, url)).resolves.toBe('copied')
  })

  it('fails when neither share nor clipboard works', async () => {
    await expect(shareLink({}, url)).resolves.toBe('failed')
    const clipboard = {
      writeText: vi.fn().mockRejectedValue(new Error('x')),
    } as unknown as Clipboard
    await expect(shareLink({ clipboard }, url)).resolves.toBe('failed')
  })
})
