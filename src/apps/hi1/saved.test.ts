import { describe, expect, it } from 'vitest'
import hssDomestic from '../../../tests/data/hss-domestic.txt?raw'
import portal from '../../../tests/data/hi1-portal.txt?raw'
import lineholder from '../../../tests/data/hi1-lineholder.txt?raw'
import { parseHi1 } from './hi1'
import { parseHss } from './hss'
import { withoutPersonal } from './saved'

describe('the saved HI1 or HSS', () => {
  it('has no name, employee number or phone number', () => {
    for (const text of [lineholder, portal, hssDomestic]) {
      const saved = withoutPersonal(text)
      expect(saved).not.toMatch(/SAMPLE|100000|10000\b|555-555|EMP NBR/)
    }
  })

  it('reads the same as the text that was pasted', () => {
    for (const text of [lineholder, portal]) {
      expect(parseHi1(withoutPersonal(text))).toEqual(parseHi1(text))
    }
    expect(parseHss(withoutPersonal(hssDomestic))).toEqual(parseHss(hssDomestic))
  })

  it('a second save gives the same text', () => {
    const once = withoutPersonal(lineholder)
    expect(withoutPersonal(once)).toBe(once)
  })
})
