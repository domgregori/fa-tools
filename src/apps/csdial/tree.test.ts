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
    // The first menu (keys that start with a number) comes first, then Departments (#).
    const firstHash = paths.indexOf('#')
    expect(firstHash).toBeGreaterThan(0)
    expect(paths.slice(0, firstHash).every((p) => /^\d/.test(p))).toBe(true)
    expect(paths.slice(firstHash).every((p) => p.startsWith('#'))).toBe(true)
    expect(paths.slice(paths.indexOf('#'), paths.indexOf('#') + 3)).toEqual(['#', '#0', '#1'])
    expect(r.tree.choices.find((c) => c.path === '#32')).toMatchObject({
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
    expect(bad(head + '"1" = { name = "A", ask = "fleet" }')).toMatch(/\[ask.fleet\] is missing/)
    const ask = (options: string) =>
      bad(head + '"1" = { name = "A", ask = "f" }\n[ask.f]\ntitle = "F"\noptions = ' + options)
    expect(ask('[]')).toMatch(/no options/)
    expect(ask('[{ name = "X", keys = "3a" }]')).toMatch(/only be 0 to 9/)
    expect(ask('[{ keys = "3" }]')).toMatch(/no name/)
  })

  it('reads the fleet types for Crew Tracking, in the order of the file', () => {
    const r = parseTree(file)
    if (!r.ok) throw new Error(r.message)
    const tracking = r.tree.choices.find((c) => c.path === '#2')
    expect(tracking?.ask?.title).toBe('Fleet type')
    expect(tracking?.ask?.prompt).toBe('Please enter 3 char…')
    expect(tracking?.ask?.options).toEqual([
      { name: 'A320', keys: '320' },
      { name: 'A319', keys: '319' },
      { name: 'A321', keys: '321' },
      { name: '737', keys: '737' },
      { name: '777', keys: '777' },
      { name: '787', keys: '787' },
    ])
    expect(r.tree.choices.find((c) => c.path === '#33')?.ask).toBeNull()
  })

  it('gives a choice under one that asks the same question, after the same keys', () => {
    const r = parseTree(
      head +
        '"#" = "D"\n"#2" = { name = "Tracking", ask = "f" }\n"#21" = "Delays"\n"#3" = "CS"\n' +
        '[ask.f]\ntitle = "Fleet type"\noptions = [{ name = "737", keys = "737" }]',
    )
    if (!r.ok) throw new Error(r.message)
    const at = (p: string) => r.tree.choices.find((c) => c.path === p)
    expect(at('#21')).toMatchObject({ askAt: 2, ask: { title: 'Fleet type' } })
    expect(at('#2')).toMatchObject({ askAt: 2 })
    expect(at('#3')?.ask).toBeNull()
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
    // A value CS asks for (the fleet type) follows after one more wait.
    expect(dialHref('+15550100000', '#2', login, '320')).toBe(
      'tel:+15550100000;2219123456;%232;320',
    )
    expect(dialHref('+15550100000', '#2', null, '320')).toBe('tel:+15550100000')
    // A choice under #2: the fleet goes between # 2 and the last key.
    expect(dialHref('+15550100000', '#21', login, '737', 2)).toBe(
      'tel:+15550100000;2219123456;%232;737;1',
    )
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
