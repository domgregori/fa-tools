import type { GlyphName } from '../shell/glyphs'

/** Icon colors: system hues, each drawn as a top-light gradient. */
export type IconColor =
  | 'orange'
  | 'indigo'
  | 'green'
  | 'blue'
  | 'teal'
  | 'red'
  | 'purple'
  | 'yellow'
  | 'forest'
  | 'pink'
  | 'gray'

/** Top and bottom stops of each icon gradient. */
export const iconGradient: Record<IconColor, [string, string]> = {
  orange: ['#ffb340', '#f07f00'],
  indigo: ['#7b79f0', '#4f4cc9'],
  green: ['#4fd77a', '#22a84b'],
  blue: ['#3d9bff', '#0a6fe8'],
  teal: ['#4fc8dc', '#1e98ae'],
  red: ['#ff6b60', '#e5352b'],
  purple: ['#c77ef0', '#9a48c9'],
  yellow: ['#ffd84d', '#f0b400'],
  forest: ['#3f9a5e', '#1d6538'],
  pink: ['#ff7aa8', '#e0457a'],
  gray: ['#a4a4ab', '#76767d'],
}

export function iconStyle(color: IconColor): string {
  const [c1, c2] = iconGradient[color]
  return `--c1:${c1};--c2:${c2}`
}

export interface ToolApp {
  id: string
  name: string
  /** Short line for search results and accessibility. */
  description: string
  tags: string[]
  glyph: GlyphName
  color: IconColor
  /** Always last on Apps, and never a favorite (Share App, Donate). */
  last?: boolean
  /** Only in dev mode (src/lib/dev-mode.svelte.ts): not on Apps, in search or at its link. */
  dev?: boolean
}

export const apps: ToolApp[] = [
  {
    id: 'dutyday',
    name: 'Dutyday Calc',
    description: 'When the door must close before you go illegal on duty time.',
    tags: ['duty', 'legal', 'legality', 'illegal', 'duty day', 'on-duty', 'door'],
    glyph: 'stopwatch',
    color: 'orange',
  },
  {
    id: 'breaks',
    name: 'Breaks Calc',
    description: 'Splits the crew rest time on a flight into equal breaks before arrival.',
    tags: ['break', 'breaks', 'crew rest', 'rest', 'bunk', 'ipd'],
    glyph: 'bed',
    color: 'teal',
  },
  {
    id: 'cba',
    name: 'Contract',
    description: 'The 2024 AA–APFA contract, offline and searchable.',
    tags: ['cba', 'contract', 'apfa', 'agreement', 'section', 'letter', 'loa', 'rules'],
    glyph: 'book',
    color: 'indigo',
  },
  {
    id: 'pay',
    name: 'Pay Protection',
    description:
      'Trip cancelled, changed, or you cannot legally fly it? See if you are still paid.',
    tags: [
      'pay',
      'pay protection',
      'protected',
      'illegal',
      'no fault',
      'contractual',
      'rest',
      'split on',
      'split off',
      'direct conflict',
      'conflict',
      'late',
      'cancel',
      'cancelled',
      'cancellation',
      'reschedule',
      'rescheduled',
      'schedule change',
      'reroute',
      'misconnect',
      'equipment',
      'equipment substitution',
      'delay',
    ],
    glyph: 'shield',
    color: 'green',
  },
  {
    id: 'contacts',
    name: 'Contacts',
    description: 'Phone numbers, emails and links you need on a trip. Tap to call.',
    tags: [
      'contacts',
      'contact',
      'directory',
      'phone',
      'phone number',
      'number',
      'call',
      'email',
      'base',
      'apfa',
    ],
    glyph: 'phone',
    color: 'gray',
  },
  {
    id: 'cs-dial',
    name: 'CS Quick Dial',
    description: 'Call Crew Scheduling and go straight to the menu you need.',
    tags: [
      'cs',
      'crew scheduling',
      'scheduling',
      'call',
      'phone',
      'phone tree',
      'dial',
      'quick dial',
      'vip',
      'vip crew',
      'sick',
      'hotel',
      'limo',
      'tracking',
      'standby',
    ],
    glyph: 'dialpad',
    color: 'purple',
  },
  {
    id: 'pay-rate',
    name: 'Pay Rate',
    description: 'Your hourly rate from the contract, and pay for your credit hours.',
    tags: [
      'pay',
      'rate',
      'hourly',
      'wage',
      'graduation date',
      'start date',
      'hire date',
      'years of service',
      'raise',
    ],
    glyph: 'dollar',
    color: 'blue',
  },
  {
    id: 'holidays',
    name: 'Holidays',
    description: 'Critical periods, incentive points and the double-pay Holiday Days.',
    tags: [
      'holiday',
      'holiday pay',
      'double pay',
      'critical period',
      'incentive point',
      'thanksgiving',
      'christmas',
      'new year',
      'july',
    ],
    glyph: 'fireworks',
    color: 'red',
  },
  {
    id: 'hbr',
    name: 'Rest/DoubleUp',
    description: 'Home base rest and how far you can waive it, double up limits, and VE.',
    tags: [
      'hbr',
      'home base rest',
      'rest',
      'waive',
      'waiver',
      'buffer',
      'double up',
      'doubleup',
      'legal',
      'legality',
      'illegal',
      'far rest',
      'contractual rest',
      've',
      'voluntary extension',
      'duty limits',
    ],
    glyph: 'moon',
    color: 'yellow',
  },
  {
    id: 'boarding',
    name: 'Boarding Calc',
    description: 'When boarding starts, your report time, and your boarding pay.',
    tags: [
      'boarding',
      'board',
      'boarding time',
      'boarding pay',
      'on board',
      'onboard',
      'report',
      'report time',
      'departure',
      'pay no credit',
    ],
    glyph: 'boarding',
    color: 'indigo',
  },
  {
    id: 'codes',
    name: 'Removal Codes',
    description: 'What an add or removal code on your HI1 means, and if it is paid.',
    tags: [
      'codes',
      'code',
      'add code',
      'removal code',
      'reason code',
      'decs',
      'hi1',
      'removed',
      'paid',
      'unpaid',
    ],
    glyph: 'sabre',
    color: 'forest',
  },
  {
    id: 'rap',
    name: 'RAP Calc',
    description: 'Your RAP after reserve rest, the latest report, and if a trip can be assigned.',
    tags: [
      'rap',
      'reserve',
      'reserve availability period',
      'reserve rest',
      'rest',
      'call out',
      'callout',
      'report',
      'latest report',
      'flex day',
      'assign',
      'legal',
    ],
    glyph: 'clock',
    color: 'pink',
  },
  {
    id: 'links',
    name: 'Links',
    description: 'Useful web pages in one place. Open or copy a link.',
    tags: ['links', 'link', 'websites', 'website', 'web', 'pages', 'resources', 'bookmarks'],
    glyph: 'link',
    color: 'teal',
  },
  {
    id: 'vacation',
    name: 'Vacation',
    description: 'The vacation days you earn, vacation pay, filler days and the bid dates.',
    tags: [
      'vacation',
      'vacation days',
      'accrual',
      'accrue',
      'filler days',
      'vacation bid',
      'time off',
      'days off',
      'pto',
    ],
    glyph: 'sun',
    color: 'yellow',
  },
  {
    id: 'schedule',
    name: 'Schedule',
    description: 'Paste your schedule from the FA portal to see your month, trips and layovers.',
    tags: [
      'schedule',
      'my schedule',
      'month',
      'calendar',
      'trips',
      'sequences',
      'layover',
      'hotel',
      'faportal',
    ],
    glyph: 'trips',
    color: 'teal',
    dev: true,
  },
  {
    id: 'hi1',
    name: 'HI1 Reader',
    description: 'Paste your HI1 or an HSS to see your trips, pay and RIGs in plain words.',
    tags: ['hi1', 'hss', 'hi3', 'schedule', 'pay', 'credit', 'rig', 'trips', 'sequence'],
    glyph: 'sheet',
    color: 'forest',
  },
  // Always last, and never a favorite.
  {
    id: 'share',
    name: 'Share App',
    description: 'A QR code and a link to give FA Tools to another FA.',
    tags: ['share', 'qr', 'qr code', 'link', 'send', 'invite'],
    glyph: 'share',
    color: 'blue',
    last: true,
  },
  {
    id: 'donate',
    name: 'Donate',
    description: 'A note from the maker, and a link to donate on Ko-fi.',
    tags: ['donate', 'donation', 'ko-fi', 'kofi', 'tip', 'support', 'maker'],
    glyph: 'heart',
    color: 'red',
    last: true,
  },
]

export function findApp(id: string): ToolApp | undefined {
  return apps.find((a) => a.id === id)
}

/** The tools to show: the dev tools only in dev mode. */
export function shownApps(dev: boolean): ToolApp[] {
  return dev ? apps : apps.filter((a) => !a.dev)
}

/**
 * Favorites first, in the order they were added, then every other tool, then the tools that are
 * always last (they are never favorites). Unknown ids are skipped.
 */
export function orderByFavorites(list: ToolApp[], favorites: string[]): ToolApp[] {
  const tools = list.filter((a) => !a.last)
  const first = favorites.flatMap((id) => tools.filter((a) => a.id === id))
  return [
    ...first,
    ...tools.filter((a) => !favorites.includes(a.id)),
    ...list.filter((a) => a.last),
  ]
}

/** Match by name, description or tag; every word of the query must match. */
export function searchApps(query: string, list: ToolApp[] = apps): ToolApp[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return list
  return list.filter((a) => {
    const haystack = [a.name, a.description, ...a.tags].join(' ').toLowerCase()
    return words.every((w) => haystack.includes(w))
  })
}
