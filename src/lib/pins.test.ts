import { describe, expect, it } from 'vitest'
import { isPinned, PIN_TEXT_MAX, pinText, shorten, togglePin, unpin, type CbaPin } from './pins'

const pin = (addr: string): CbaPin => ({ addr, title: 'Hours of Service', text: 'Text' })
const addrs = (pins: CbaPin[]) => pins.map((p) => p.addr)

describe('contract pins', () => {
  it('pins a place last, and unpins it when it is pinned', () => {
    let pins = togglePin([], pin('11'))
    pins = togglePin(pins, pin('11.D.1.a'))
    expect(addrs(pins)).toEqual(['11', '11.D.1.a'])
    expect(isPinned(pins, '11.D.1.a')).toBe(true)
    pins = togglePin(pins, pin('11'))
    expect(addrs(pins)).toEqual(['11.D.1.a'])
    expect(addrs(unpin(pins, '11.D.1.a'))).toEqual([])
  })

  it('keeps a short, one-line start of the paragraph', () => {
    expect(shorten('  Two\nlines ')).toBe('Two lines')
    const long = 'word '.repeat(60)
    const short = shorten(long)
    expect(short.length).toBeLessThanOrEqual(PIN_TEXT_MAX + 1)
    expect(short).toMatch(/word…$/)
    expect(togglePin([], { ...pin('11'), text: long })[0].text).toBe(short)
  })

  it('shows text in capitals in Title Case, and other text as written', () => {
    expect(pinText('INTERNATIONAL PAY')).toBe('International Pay')
    expect(pinText('HOURS OF SERVICE AND THE RESERVE')).toBe('Hours of Service and the Reserve')
    expect(pinText('OF RECORD')).toBe('Of Record')
    expect(pinText("FLIGHT ATTENDANT'S PAY (A)")).toBe("Flight Attendant's Pay (A)")
    expect(pinText('Flight time pay and FAA rules.')).toBe('Flight time pay and FAA rules.')
    expect(pinText('1.')).toBe('1.')
  })
})
