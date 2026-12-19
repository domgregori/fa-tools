/** One of the seven duty-period types the CBA treats differently. */
export type TripType =
  'domestic' | 'domestic-long' | 'odan' | 'intl-nr' | 'intl-mr' | 'intl-lr' | 'intl-xl'

/** What the last leg of the duty period is, which sets the release time. */
export type LastLeg = 'domestic' | 'international'

/** A duty-period type with its wording and the CBA reference of its on-duty maximum. */
export interface TripRule {
  type: TripType
  /** Shown on the choice button. */
  label: string
  /** Short name for the result screen. */
  short: string
  /** One line under the label. */
  description: string
  /** CBA reference of the on-duty max. */
  maxRef: string
  /** True: the user says if the last leg is domestic or international. */
  askLastLeg: boolean
}

/** Every duty-period rule, in the order the choice buttons appear. */
export const tripRules: TripRule[] = [
  {
    type: 'domestic',
    label: 'Domestic or Canada',
    short: 'Domestic',
    description: 'Only domestic or Canada flying in this duty period.',
    maxRef: 'CBA 11.F.1',
    askLastLeg: false,
  },
  {
    type: 'domestic-long',
    label: 'Domestic 2-leg, over 8:59 hours blocked',
    short: 'Domestic 2-leg',
    description:
      'One duty period, no more than 2 live legs, more than 8:59 hours blocked. For example ORD–SFO–ORD.',
    maxRef: 'CBA 11.E (note)',
    askLastLeg: false,
  },
  {
    type: 'odan',
    label: 'ODAN',
    short: 'ODAN',
    description: 'On-duty all-nighter: one duty period, no more than 2 legs.',
    maxRef: 'CBA 11.L.1',
    askLastLeg: true,
  },
  {
    type: 'intl-nr',
    label: 'International Non-Long Range (NR)',
    short: 'NR',
    description: 'Any mix of international and domestic legs, no leg over 12:00 hours blocked.',
    maxRef: 'CBA 14.D.1',
    askLastLeg: true,
  },
  {
    type: 'intl-mr',
    label: 'International Mid-Range (MR)',
    short: 'MR',
    description: '1 domestic + 1 IPD leg, or a 2-NIPD turn. Scheduled over 14:00 duty.',
    maxRef: 'CBA 14.D.2',
    askLastLeg: true,
  },
  {
    type: 'intl-lr',
    label: 'International Long Range (LR)',
    short: 'LR',
    description: 'One IPD leg of over 12:00, up to 14:15 hours blocked.',
    maxRef: 'CBA 14.D.3',
    askLastLeg: true,
  },
  {
    type: 'intl-xl',
    label: 'International Extended Long Range (XL)',
    short: 'XL',
    description: 'One IPD leg of over 14:15 hours blocked.',
    maxRef: 'CBA 14.D.4',
    askLastLeg: false,
  },
]

/** A domestic operational on-duty band, keyed by sign-in time in home base time. */
export interface DomesticBand {
  /** First clock minute in the band (inclusive). */
  from: number
  /** Last clock minute in the band (inclusive). */
  to: number
  /** On-duty max in minutes. */
  max: number
  /** Human-readable band, for example '0500–1659'. */
  label: string
}

/** Domestic operational on-duty max by sign-in time in home base time (CBA 11.F.1, 11.F.2). */
export const domesticBands: DomesticBand[] = [
  { from: 300, to: 1019, max: 900, label: '0500–1659' }, // 15:00
  { from: 1020, to: 1379, max: 780, label: '1700–2259' }, // 13:00
  { from: 1380, to: 299, max: 720, label: '2300–0459' }, // 12:00, wraps past midnight
]

/** Fixed on-duty max in minutes (and 'domestic-long') for each trip type that has one. */
export const fixedMax: Record<Exclude<TripType, 'domestic' | 'intl-xl'>, number> = {
  'domestic-long': 900,
  odan: 900,
  'intl-nr': 960,
  'intl-mr': 1020,
  'intl-lr': 1080,
}

/** MR on-duty max in minutes when an operational fuel landing happens (CBA 14.D.2.b). */
export const MR_FUEL_LANDING_MAX = 1080

/** XL extension over the original scheduled duty, in minutes (CBA 14.D.4). */
export const XL_EXTENSION = 180

/** Release time after block-in: minutes and its CBA reference, by last-leg kind. */
export const release: Record<LastLeg, { minutes: number; ref: string }> = {
  domestic: { minutes: 15, ref: 'CBA 11.N.4' },
  international: { minutes: 30, ref: 'CBA 14.E' },
}

/** Look up one trip rule by type. */
export function findTripRule(type: TripType): TripRule {
  const rule = tripRules.find((r) => r.type === type)
  if (!rule) throw new Error(`Unknown trip type: ${type}`)
  return rule
}
