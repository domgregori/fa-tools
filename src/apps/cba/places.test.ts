import { describe, expect, it } from 'vitest'
import { PIN_TEXT_MAX } from '../../lib/pins'
import { placeFor } from './places'

describe('a pinned place from the contract', () => {
  it('has the section title and the start of the paragraph', () => {
    const place = placeFor('11.D.1.a')
    expect(place?.title).toBe('Hours of Service')
    expect(place?.text).toMatch(/^Flight time pay/)
    expect(place!.text.length).toBeLessThanOrEqual(PIN_TEXT_MAX + 1)
  })

  it('finds the timeline and refuses a section that is not there', () => {
    expect(placeFor('IT')?.title).toBeTruthy()
    expect(placeFor('99.Z')).toBeNull()
  })
})
