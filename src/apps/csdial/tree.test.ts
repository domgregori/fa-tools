import { describe, expect, it } from 'vitest'
import file from '../../../content/cs-dial/phone-tree.toml?raw'
import { decodeLogin, encodeLogin, keypadDigits, loginReady } from './login'
import { encode } from '../../lib/cipher'
import { findTreeLeaks, TREE_SALT } from './leaks'
import { dialHref, keysText, parseTree } from './tree'

const head = 'phone = "1-555-TEST"\ndial = "+15550100000"\n[menu]\n'

describe('the phone tree file', () => {
  it('reads the real file, with Departments after the first menu', () => {
    const r = parseTree(file)
    if (!r.ok) throw new Error(r.message)
    const paths = r.tree.choices.map((c) => c.path)
    expect(paths.slice(0, 4)).toEqual(['1', '2', '22', '23'])
    expect(paths.indexOf('#')).toBeGreaterThan(paths.indexOf('83'))
    expect(paths.slice(paths.indexOf('#'), paths.indexOf('#') + 3)).toEqual(['#', '#0', '#1'])
    expect(r.tree.choices.find((c) => c.path === '#33')).toMatchObject({
      name: 'Calling in sick',
      depth: 2,
    })
  })

  it('sorts by keys, whatever the order in the file, and keeps notes', () => {
    const r = parseTree(
      head + '"#" = "Departments"\n"2" = "Bid"\n"#3" = { name = "CS", note = "24 h" }\n"1" = "A"',
    )
    expect(r.ok && r.tree.choices.map((c) => [c.path, c.note])).toEqual([
      ['1', ''],
      ['2', ''],
      ['#', ''],
      ['#3', '24 h'],
    ])
  })

  it('says what is wrong in a bad file', () => {
    const bad = (text: string) => {
      const r = parseTree(text)
      return r.ok ? '' : r.message
    }
    expect(bad('not = toml = x')).toMatch(/not TOML/)
    expect(bad(head + '"#33" = "Sick"')).toMatch(/"#3" is missing/)
    expect(bad(head + '"9a" = "X"')).toMatch(/only be 0 to 9/)
    expect(bad(head + '"1" = ""')).toMatch(/no name/)
    expect(bad(head.replace('+15550100000', '1-555-NOT-DIGITS') + '"1" = "A"')).toMatch(/dial/)
    expect(bad(head)).toMatch(/no choices/)
  })
})

describe('dialing', () => {
  const login = { employee: '123456', password: 'ab1Z' }

  it('turns password letters into keypad digits', () => {
    expect(keypadDigits('ab1Z')).toBe('2219')
    expect(keypadDigits('CREW')).toBe('2739')
  })

  it('dials the number, then the login and the keys after waits', () => {
    expect(dialHref('+15550100000', '#33', login)).toBe('tel:+15550100000;2219123456;%2333')
    expect(dialHref('+15550100000', '22', login)).toBe('tel:+15550100000;2219123456;22')
    // Call CS: the login only, no menu keys.
    expect(dialHref('+15550100000', '', login)).toBe('tel:+15550100000;2219123456')
  })

  it('dials only the number when the login is not complete', () => {
    expect(loginReady(null)).toBe(false)
    expect(loginReady({ employee: '123456', password: 'ab1' })).toBe(false)
    expect(loginReady({ employee: '12a456', password: 'ab1Z' })).toBe(false)
    expect(dialHref('+15550100000', '#33', { employee: '', password: '' })).toBe('tel:+15550100000')
  })

  it('shows the keys to press', () => {
    expect(keysText('#33')).toBe('# → 3 → 3')
  })
})

describe('the stored login', () => {
  it('is encoded: no employee number or password in plain text', () => {
    const code = encodeLogin({ employee: '123456', password: 'ab1Z' })
    expect(code).toMatch(/^~/)
    expect(code).not.toContain('123456')
    expect(code).not.toContain('ab1Z')
    expect(decodeLogin(code)).toEqual({ employee: '123456', password: 'ab1Z' })
  })

  it('refuses a value that is not an encoded login', () => {
    expect(decodeLogin({ employee: '123456', password: 'ab1Z' })).toBeNull()
    expect(decodeLogin('123456ab1Z')).toBeNull()
    expect(decodeLogin(null)).toBeNull()
  })
})

describe('the number in the file', () => {
  it('is encoded in the real file and decodes to + and digits', () => {
    expect(findTreeLeaks(file)).toEqual([])
    const r = parseTree(file)
    expect(r.ok && r.tree.dial).toMatch(/^\+1\d{10}$/)
    expect(r.ok && r.tree.phone).not.toMatch(/^~/)
  })

  it('reads an encoded file and finds a plain number', () => {
    const encoded = `phone = "${encode('1-555-TEST', TREE_SALT)}"\ndial = "${encode('+15550100000', TREE_SALT)}"\n[menu]\n"1" = "A"`
    expect(parseTree(encoded)).toMatchObject({
      ok: true,
      tree: { dial: '+15550100000', phone: '1-555-TEST' },
    })
    expect(findTreeLeaks(encoded)).toEqual([])
    expect(findTreeLeaks(head + '"1" = "A"')).toEqual([
      'phone is not encoded',
      'dial is not encoded',
      'line 2 has a phone number: dial = "+15550100000"',
    ])
  })
})
