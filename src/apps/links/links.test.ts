import { describe, expect, it } from 'vitest'
import text from '../../../content/links/links.csv?raw'
import { parseCsv, writeCsv } from '../contacts/csv'
import {
  display,
  linkProblems,
  linkRows,
  listProblems,
  normalLink,
  readLinks,
  searchText,
  sortLinks,
  type Link,
} from './links'

const one = (over: Partial<Link> = {}): Link => ({
  title: 'APFA Codes',
  info: 'APFA',
  link: 'https://www.apfa.org/codes/',
  notes: '',
  tags: ['codes'],
  added: '2026-12-23',
  lastChecked: '',
  ...over,
})

describe('the links file', () => {
  const links = readLinks(parseCsv(text))

  it('reads, has no problems, and is sorted by title', () => {
    expect(links.length).toBeGreaterThan(0)
    expect(listProblems(links)).toEqual([])
    expect(links.map((l) => l.title)).toEqual(sortLinks(links).map((l) => l.title))
  })

  it('writes back to the same text', () => {
    expect(writeCsv(linkRows(links))).toBe(text)
  })
})

describe('reading and checking links', () => {
  it('reads the columns in any order, and the tags', () => {
    const rows = parseCsv(
      'link,title,tags,info,notes,added,last_checked\nhttps://a.org,A,"x; y ;",,,2026-01-02,\n',
    )
    expect(readLinks(rows)[0]).toMatchObject({
      title: 'A',
      link: 'https://a.org',
      tags: ['x', 'y'],
    })
  })

  it('stops on a missing column', () => {
    expect(() => readLinks(parseCsv('title,link\nA,https://a.org\n'))).toThrow(/info/)
  })

  it('finds a bad link, a bad date and a link that is there two times', () => {
    expect(linkProblems(one())).toEqual([])
    expect(linkProblems(one({ title: '', link: 'apfa.org' }))).toHaveLength(2)
    expect(linkProblems(one({ added: '12/23/2026' }))).toHaveLength(1)
    expect(listProblems([one(), one({ link: 'https://apfa.org/codes' })])).toHaveLength(1)
    expect(normalLink('https://WWW.APFA.org/codes/')).toBe('apfa.org/codes')
  })

  it('searches the title, info, notes and tags, not the address', () => {
    const s = searchText(one({ notes: 'Sabre', tags: ['removal'] }))
    expect(s).toContain('sabre')
    expect(s).toContain('removal')
    expect(s).not.toContain('https')
  })
})

describe('display', () => {
  it('shows -> as an arrow', () => {
    expect(display('Jetnet -> Travel -> myIdTravel')).toBe('Jetnet → Travel → myIdTravel')
    expect(display('no arrow - here')).toBe('no arrow - here')
  })
})
