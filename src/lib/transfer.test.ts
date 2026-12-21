import { describe, expect, it } from 'vitest'
import {
  cleanSettings,
  codeFromRoute,
  codeFromText,
  decodeSettings,
  describeSettings,
  encodeSettings,
  importLink,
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
  'cba-pins': [
    { addr: '11.D.1.a', title: 'Hours of Service', text: 'Flight time pay…', at: '2026-12-21' },
  ],
  'card-order': ['pin:11.D.1.a', 'answer:dutyday'],
  'contacts-base': 'MIA',
  'dutyday-input': { kind: 'domestic', station: 'MIA', signIn: '06:00', tried: true },
  'breaks-input': { breaks: 3, round5: true, midOn: false, midLength: '45m', midAfter: null },
  'contacts-pins': ['Crew Scheduling'],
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
      }),
    ).toEqual({
      'text-size': sample['text-size'],
      'cba-pins': sample['cba-pins'],
      'card-order': sample['card-order'],
      'breaks-input': sample['breaks-input'],
      'contacts-pins': sample['contacts-pins'],
    })
    expect(cleanSettings('text')).toEqual({})
    expect(cleanSettings({ 'cba-pins': [{ addr: 1 }] })).toEqual({})
  })

  it('refuses a broken code, an unknown version and a code with no settings', async () => {
    const code = await encodeSettings(sample)
    expect(await decodeSettings(code.slice(0, -6))).toBeNull()
    expect(await decodeSettings('2' + code.slice(1))).toBeNull()
    expect(await decodeSettings('1.###')).toBeNull()
    expect(await decodeSettings('')).toBeNull()
    expect(await decodeSettings(await encodeSettings({ answers: {} }))).toBeNull()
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
      '1 pinned contract place',
      'The order of the cards on Apps',
      '1 pinned contact',
      'Appearance: Dark',
      'Text size: Larger',
      'Contacts base: MIA',
      'Your values in Dutyday Calc and Breaks Calc',
    ])
    expect(describeSettings({ 'contacts-base': '' })).toEqual(['Contacts base: All bases'])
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
