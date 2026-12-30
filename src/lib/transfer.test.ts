import { describe, expect, it } from 'vitest'
import {
  cleanSettings,
  pinsFromPlaces,
  codeFromRoute,
  codeFromText,
  decodeSettings,
  describeSettings,
  encodeSettings,
  importLink,
  linkFromText,
  NOT_MOVED,
  SETTINGS,
} from './transfer'

// Every source file, to find the storage keys the app uses.
const sources = import.meta.glob(['/src/**/*.{ts,svelte}', '!/src/**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const sample = {
  favorites: ['dutyday', 'cba'],
  appearance: 'dark',
  'text-size': 'larger',
  'cba-pins': ['11.D.1.a', 'IT.3'],
  'cba-bookmarks': ['11.D.1.a', '25.O', 'IT.3'],
  'card-order': ['pin:11.D.1.a', 'answer:dutyday'],
  'dutyday-input': { kind: 'domestic', station: 'MIA', signIn: '06:00', tried: true },
  'breaks-input': { breaks: 3, round5: true, midOn: false, midLength: '45m', midAfter: null },
  'contacts-pins': ['Crew Scheduling'],
  'cs-dial-pins': ['#33', '23'],
  'graduation-date': '2020-03-15',
  'unpaid-leave-months': 7,
}

describe('settings link', () => {
  it('encodes and decodes the settings, in a short code that fits in a link', async () => {
    const code = await encodeSettings(sample)
    expect(code).toMatch(/^1\.[A-Za-z0-9_-]+$/)
    expect(code.length).toBeLessThan(600)
    expect(await decodeSettings(code)).toEqual(sample)
  })

  it('leaves out unknown keys and bad values', () => {
    expect(
      cleanSettings({
        ...sample,
        answers: { dutyday: {} },
        'welcome-seen': true,
        appearance: 'neon',
        favorites: [1, 2],
        'contacts-base': '<script>',
        'dutyday-input': { nested: { a: 1 } },
        // The leaves stay on the old phone: only the total moves.
        'unpaid-leaves': [{ type: 'Medical', start: '2024-01-01', end: '2024-11-30' }],
      }),
    ).toEqual({
      'text-size': sample['text-size'],
      'cba-pins': sample['cba-pins'],
      'cba-bookmarks': sample['cba-bookmarks'],
      'card-order': sample['card-order'],
      'breaks-input': sample['breaks-input'],
      'contacts-pins': sample['contacts-pins'],
      'cs-dial-pins': sample['cs-dial-pins'],
      'graduation-date': sample['graduation-date'],
      'unpaid-leave-months': 7,
    })
    expect(cleanSettings({ 'graduation-date': '2020-02-30' })).toEqual({})
    expect(cleanSettings({ 'unpaid-leave-months': 2.5 })).toEqual({})
    expect(cleanSettings({ 'unpaid-leave-months': -1 })).toEqual({})
    expect(cleanSettings({ 'cs-dial-pins': ['#33', 'x<'] })).toEqual({})
    expect(cleanSettings('text')).toEqual({})
    expect(cleanSettings({ 'cba-pins': [{ addr: 1 }] })).toEqual({})
    expect(cleanSettings({ 'cba-pins': ['11.D', '<b>'] })).toEqual({})
    expect(cleanSettings({ 'cba-bookmarks': ['11.D', '<b>'] })).toEqual({})
    // A bookmark moves as its place only, like a pin.
    expect(
      cleanSettings({ 'cba-bookmarks': [{ addr: '11.D', title: 'T', text: 'x', at: 'y' }] }),
    ).toEqual({ 'cba-bookmarks': ['11.D'] })
  })

  it('refuses a broken code, an unknown version and a code with no settings', async () => {
    const code = await encodeSettings(sample)
    expect(await decodeSettings(code.slice(0, -6))).toBeNull()
    expect(await decodeSettings('2' + code.slice(1))).toBeNull()
    expect(await decodeSettings('1.###')).toBeNull()
    expect(await decodeSettings('')).toBeNull()
    expect(await decodeSettings(await encodeSettings({ answers: {} }))).toBeNull()
  })

  it('keeps only the link from a pasted message', () => {
    expect(linkFromText('My FA Tools settings. Open this link: https://x.test/#/import/1.ab')).toBe(
      'https://x.test/#/import/1.ab',
    )
    expect(linkFromText('https://x.test/#/import/1.ab thanks')).toBe('https://x.test/#/import/1.ab')
    expect(linkFromText('1.ab')).toBe('1.ab')
  })

  it('finds the code in a pasted link or alone', () => {
    const link = importLink('https://example.com/fa-tools/', '1.abc_D-9')
    expect(link).toBe('https://example.com/fa-tools/#/import/1.abc_D-9')
    expect(codeFromText(`  ${link}\n`)).toBe('1.abc_D-9')
    expect(codeFromText('My settings: ' + link)).toBe('1.abc_D-9')
    expect(codeFromText('1.abc_D-9')).toBe('1.abc_D-9')
    expect(codeFromText('https://example.com/fa-tools/')).toBeNull()
    expect(codeFromText('hello')).toBeNull()
    expect(codeFromRoute('import/1.abc')).toBe('1.abc')
    expect(codeFromRoute('settings')).toBeNull()
  })

  it('says what an import changes', () => {
    expect(describeSettings(sample)).toEqual([
      '2 favorite tools',
      '2 pinned contract places',
      '3 contract bookmarks',
      'The order of the cards on Apps',
      '1 pinned contact',
      'Appearance: Dark',
      'Text size: Larger',
      'Start date: 2020-03-15',
      'Unpaid leave months: 7',
      '2 pinned quick dials',
      'Your values in Dutyday Calc and Breaks Calc',
    ])
    // The base chosen in Contacts stays on the old phone.
    expect(describeSettings({ 'contacts-base': 'MIA' })).toEqual([])
    expect(cleanSettings({ 'contacts-base': 'MIA' })).toEqual({})
  })

  it('moves each storage key the app uses, or says why not', () => {
    const keys = new Set<string>()
    for (const text of Object.values(sources)) {
      for (const m of text.matchAll(/\b[A-Z][A-Z_]*_KEY\s*=\s*'([^']+)'/g)) keys.add(m[1])
    }
    expect(keys.size).toBeGreaterThan(10)
    const missing = [...keys].filter((k) => !(k in SETTINGS) && !(k in NOT_MOVED))
    // A key here needs a place in SETTINGS or NOT_MOVED in src/lib/transfer.ts.
    expect(missing).toEqual([])
    expect(Object.keys(SETTINGS).filter((k) => k in NOT_MOVED)).toEqual([])
  })
})

describe('contract pins in a settings link', () => {
  const pin = (addr: string) => ({ addr, title: 'Hours of Service', text: 'Long text…', at: 'x' })

  it('carries only the places, also from a link made before this change', () => {
    expect(cleanSettings({ 'cba-pins': [pin('11.D.1.a'), pin('IT')] })).toEqual({
      'cba-pins': ['11.D.1.a', 'IT'],
    })
  })

  it('makes the pins again in the same order, newest last, and drops unknown places', () => {
    const lookup = (addr: string) =>
      addr === '99.Z' ? null : { title: `Title ${addr}`, text: `Text ${addr}` }
    const now = new Date('2026-12-21T12:00:00Z')
    expect(pinsFromPlaces(['11.D', '99.Z', 'IT.3', '11.D'], lookup, now)).toEqual([
      { addr: '11.D', title: 'Title 11.D', text: 'Text 11.D', at: '2026-12-21T11:59:59.000Z' },
      { addr: 'IT.3', title: 'Title IT.3', text: 'Text IT.3', at: '2026-12-21T12:00:00.000Z' },
    ])
  })

  it('makes a link with many pins much shorter than the pins', async () => {
    const places = Array.from({ length: 8 }, (_, i) => `11.D.${i + 1}.a`)
    const code = await encodeSettings({ 'cba-pins': places })
    expect(code.length).toBeLessThan(120)
  })
})
