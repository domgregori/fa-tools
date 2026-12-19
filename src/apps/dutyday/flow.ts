import type { LastLeg, TripType } from './rules'

/**
 * The two-step trip type question (user decision 2026-12-19).
 * Step 1: what flying is in the duty period (FlyingKind).
 * Step 2: one narrowing question, whose choices each give a CBA trip type.
 * The CBA math in calc.ts and rules.ts does not change: this module only maps answers to a TripType.
 */
export type FlyingKind = 'domestic' | 'nipd' | 'ipd' | 'mixed'

export interface KindChoice {
  kind: FlyingKind
  label: string
  /** Short name for the answer screen, for example "IPD". */
  short: string
  description: string
}

export interface NarrowChoice {
  type: TripType
  label: string
  description: string
}

export interface NarrowQuestion {
  title: string
  /** Label of this answer in the "Your answers" list. */
  row: string
  help: string
  choices: NarrowChoice[]
}

/** Step 1 choices, in the order the buttons appear. */
export const kindChoices: KindChoice[] = [
  {
    kind: 'domestic',
    label: 'Domestic',
    short: 'Domestic',
    description: 'Only domestic or Canada flying.',
  },
  {
    kind: 'nipd',
    label: 'NIPD only',
    short: 'NIPD',
    description: 'Only international flying that is not IPD.',
  },
  {
    kind: 'ipd',
    label: 'IPD',
    short: 'IPD',
    description: 'At least one IPD leg, and no domestic legs.',
  },
  {
    kind: 'mixed',
    label: 'Mixed',
    short: 'Mixed',
    description: 'Domestic and international legs in the same duty period.',
  },
]

/** Step 2 for each kind. */
export const narrowQuestions: Record<FlyingKind, NarrowQuestion> = {
  domestic: {
    title: 'Is it an on-duty all-nighter (ODAN)?',
    row: 'ODAN',
    help: 'An ODAN is one duty period through the night, with no more than 2 legs (CBA 11.L).',
    choices: [
      {
        type: 'domestic',
        label: 'No',
        description: 'The limit comes from the sign-in time chart (CBA 11.F.1).',
      },
      {
        type: 'odan',
        label: 'Yes, ODAN',
        description: 'On-duty limit 15:00 (CBA 11.L.1).',
      },
    ],
  },
  nipd: {
    title: 'Is it a one-day turn of 2 NIPD legs, scheduled over 14:00 on duty?',
    row: '2-NIPD turn over 14:00',
    help: 'Look at the scheduled on-duty time of this duty period in the pairing.',
    choices: [
      {
        type: 'intl-nr',
        label: 'No',
        description: 'Non-Long Range (CBA 14.D.1).',
      },
      {
        type: 'intl-mr',
        label: 'Yes',
        description: 'Mid-Range (CBA 14.D.2).',
      },
    ],
  },
  ipd: {
    title: 'What is the block time of the longest IPD leg?',
    row: 'Longest IPD leg',
    help: 'Long Range and Extended Long Range allow only one IPD leg in the duty period.',
    choices: [
      {
        type: 'intl-nr',
        label: 'Up to 12:00',
        description:
          'Non-Long Range (CBA 14.D.1). Also choose this when the duty period has 2 or more IPD legs.',
      },
      {
        type: 'intl-lr',
        label: 'Over 12:00, up to 14:15',
        description: 'Long Range, one IPD leg (CBA 14.D.3).',
      },
      {
        type: 'intl-xl',
        label: 'Over 14:15',
        description: 'Extended Long Range, one IPD leg (CBA 14.D.4).',
      },
    ],
  },
  mixed: {
    title: 'Is it 1 domestic + 1 IPD leg, scheduled over 14:00 on duty?',
    row: '1 dom + 1 IPD over 14:00',
    help: 'Look at the scheduled on-duty time of this duty period in the pairing.',
    choices: [
      {
        type: 'intl-nr',
        label: 'No',
        description: 'Non-Long Range (CBA 14.D.1).',
      },
      {
        type: 'intl-mr',
        label: 'Yes',
        description: 'Mid-Range (CBA 14.D.2).',
      },
    ],
  },
}

export function findKind(kind: FlyingKind): KindChoice {
  const k = kindChoices.find((c) => c.kind === kind)
  if (!k) throw new Error(`Unknown flying kind: ${kind}`)
  return k
}

/** True when the narrowing question of this kind can give this trip type. */
export function typeFitsKind(kind: FlyingKind, type: TripType): boolean {
  return narrowQuestions[kind].choices.some((c) => c.type === type)
}

/** The choice of step 2 that gave this type, for the answer list. */
export function narrowChoice(kind: FlyingKind, type: TripType): NarrowChoice | undefined {
  return narrowQuestions[kind].choices.find((c) => c.type === type)
}

/** Only Mixed asks if the last leg is domestic or international; the other kinds set it. */
export function asksLastLeg(kind: FlyingKind): boolean {
  return kind === 'mixed'
}

/** The last leg for the calculation: set by the kind, or the user's answer for Mixed. */
export function lastLegFor(kind: FlyingKind, answer: LastLeg | null): LastLeg {
  if (kind === 'domestic') return 'domestic'
  if (kind === 'mixed') return answer ?? 'international'
  return 'international'
}

/** Name for the answer screen and the Apps card: "Domestic", "ODAN", "IPD · LR", "Mixed · MR". */
export function tripName(kind: FlyingKind, type: TripType, short: string): string {
  return kind === 'domestic' ? short : `${findKind(kind).short} · ${short}`
}

/**
 * Answers saved by a version before the two-step question have only a trip type.
 * Give back the kind when the type tells it (domestic, ODAN, LR, XL), else null (ask again).
 */
export function restoreKind(savedKind: unknown, savedType: TripType | null): FlyingKind | null {
  if (kindChoices.some((c) => c.kind === savedKind)) {
    const kind = savedKind as FlyingKind
    return savedType === null || typeFitsKind(kind, savedType) ? kind : null
  }
  if (savedType === 'domestic' || savedType === 'odan') return 'domestic'
  if (savedType === 'intl-lr' || savedType === 'intl-xl') return 'ipd'
  return null
}
