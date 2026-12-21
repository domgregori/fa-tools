import { describe, expect, it } from 'vitest'
import { decode, encode, isEncoded } from './cipher'

describe('cipher', () => {
  const values = ['+1 (555) 010-1234', 'crew@example.com', 'https://example.com/a?b=1', 'Zoë ✈︎']

  it('decodes what it encodes', () => {
    for (const v of values) expect(decode(encode(v, 'Hotel Desk'), 'Hotel Desk')).toBe(v)
  })

  it('hides the value: no phone digits, no @, no link', () => {
    const phone = encode('+1 (555) 010-1234', 'A')
    expect(isEncoded(phone)).toBe(true)
    expect(phone).not.toMatch(/555|010|1234/)
    expect(encode('crew@example.com', 'A')).not.toMatch(/@|example/)
    expect(encode('https://example.com', 'A')).not.toMatch(/http|example/)
  })

  it('gives the same output each time, and a different output for another salt', () => {
    expect(encode('5550100', 'A')).toBe(encode('5550100', 'A'))
    expect(encode('5550100', 'A')).not.toBe(encode('5550100', 'B'))
  })

  it('keeps empty and already encoded values, and returns plain text as it is', () => {
    expect(encode('', 'A')).toBe('')
    const once = encode('x', 'A')
    expect(encode(once, 'A')).toBe(once)
    expect(decode('plain', 'A')).toBe('plain')
  })
})
