import { describe, expect, it } from 'vitest'
import committed from '../../../content/contacts/contacts.csv?raw'
import { decode } from '../../lib/cipher'
import { findApp } from '../registry'
import { findLeaks, mapSecrets, phoneProblems, readContacts } from './csv'

// This test fails when a plain phone number, email or link is in the committed file.
// To fix it: edit content/contacts/contacts.plain.csv, then run `npm run contacts:encode`.
describe('the committed contacts file', () => {
  it('has no plain phone numbers, emails or links', () => {
    expect(findLeaks(committed)).toEqual([])
  })

  it('decodes to real values', () => {
    const contacts = mapSecrets(readContacts(committed), decode)
    expect(contacts.length).toBeGreaterThan(0)
    for (const c of contacts) {
      expect(c.name).not.toBe('')
      expect(phoneProblems(c.phone)).toEqual([])
      if (c.email) expect(c.email).toMatch(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i)
      if (c.website) expect(c.website).toMatch(/^https:\/\//)
    }
  })

  it('links in notes go to a tool, Settings or About (else they show as plain text)', () => {
    for (const c of readContacts(committed)) {
      for (const [, href] of c.notes.matchAll(/\]\((#\/[^)]*)\)/g)) {
        const page = href.slice(2).split('/')[0]
        expect(
          Boolean(findApp(page)) || page === 'settings' || page === 'about',
          `${c.name}: ${href}`,
        ).toBe(true)
      }
    }
  })
})
