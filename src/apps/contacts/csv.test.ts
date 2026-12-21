import { describe, expect, it } from 'vitest'
import { encode } from '../../lib/cipher'
import {
  findLeaks,
  formatPhone,
  mapSecrets,
  parseCsv,
  phoneProblems,
  readContacts,
  splitPhones,
  writeContacts,
  writeCsv,
} from './csv'

const HEADER = 'name,group,base,phone,email,website,notes'

describe('CSV', () => {
  it('reads quotes, commas and line breaks in quotes, CRLF and blank lines', () => {
    const text = 'a,"b, c","say ""hi"""\r\n\r\n1,"two\nlines",3'
    expect(parseCsv(text)).toEqual([
      ['a', 'b, c', 'say "hi"'],
      ['1', 'two\nlines', '3'],
    ])
  })

  it('writes what it reads', () => {
    const rows = [
      ['a', 'b, c', 'say "hi"'],
      ['1', 'two\nlines', ''],
    ]
    expect(parseCsv(writeCsv(rows))).toEqual(rows)
  })

  it('reads contacts by header name and sorts them by group, then name', () => {
    const text = 'notes,name,group,base,phone,email,website\nn,Zed,B,,,,\n,Amy,B,,,,\n,Bob,A,,,,'
    const contacts = readContacts(text)
    expect(contacts[0]).toEqual({
      name: 'Zed',
      group: 'B',
      base: '',
      phone: '',
      email: '',
      website: '',
      notes: 'n',
    })
    expect(readContacts(writeContacts(contacts)).map((c) => c.name)).toEqual(['Bob', 'Amy', 'Zed'])
  })

  it('stops when a column is missing', () => {
    expect(() => readContacts('name,group\nA,B')).toThrow(/missing columns: base/)
  })
})

describe('the leak guard', () => {
  const plain = `${HEADER}\nDesk,Hotels,CLT,+1 (555) 010-0300,desk@example.com,https://example.com,Ask for Sam`

  it('finds plain values in the secret columns', () => {
    expect(findLeaks(plain)).toEqual([
      'row 2 (Desk): phone is not encoded',
      'row 2 (Desk): email is not encoded',
      'row 2 (Desk): website is not encoded',
    ])
  })

  it('finds a phone number, email or link in the other columns', () => {
    const text = `${HEADER}\nA,G,,,,,Call 555-010-0300\nB,G,,,,,mail b@example.com\nC,G,,,,,see www.example.com`
    expect(findLeaks(text)).toHaveLength(3)
  })

  it('passes an encoded file, and times and short numbers in notes', () => {
    const encoded = writeContacts(mapSecrets(readContacts(plain), encode))
    expect(findLeaks(encoded)).toEqual([])
    expect(findLeaks(`${HEADER}\nA,G,,,,,Mon-Fri 0800-1700 CT\nB,G,,,,,Gate 12 (B)`)).toEqual([])
  })
})

describe('phone numbers', () => {
  it('splits a cell with more than one number on "|"', () => {
    expect(splitPhones('+17184877882|+17184877883')).toEqual(['+17184877882', '+17184877883'])
    expect(splitPhones(' +17184877882 | ')).toEqual(['+17184877882'])
    expect(splitPhones('')).toEqual([])
  })

  it('accepts + and digits, with a menu choice after "," or ";"', () => {
    expect(phoneProblems('+18175400108')).toEqual([])
    expect(phoneProblems('+5491161882627|+17865912900;1|+17865912900,2')).toEqual([])
  })

  it('rejects spaces, punctuation, a missing + and commas between numbers', () => {
    for (const bad of [
      '+1 (817) 540-0108',
      '18175400108',
      '+1817540010',
      '+18175400108, +17184877883',
    ]) {
      expect(phoneProblems(bad)).toHaveLength(1)
    }
    expect(phoneProblems('+18175400108|817-540-0108')).toHaveLength(1)
  })

  it('formats +1 numbers for the screen and leaves others as stored', () => {
    expect(formatPhone('+18175400108')).toBe('+1 (817) 540-0108')
    expect(formatPhone('+17865912900;1')).toBe('+1 (786) 591-2900;1')
    expect(formatPhone('+573175031301')).toBe('+573175031301')
  })
})
