import { dayOffset, formatClock, formatDuration } from '../../lib/time'
import {
  domesticBands,
  findTripRule,
  fixedMax,
  MR_FUEL_LANDING_MAX,
  release,
  XL_EXTENSION,
  type DomesticBand,
  type LastLeg,
  type TripType,
} from './rules'

/** Everything the dutyday calculation needs, in minutes. */
export interface DutydayInput {
  tripType: TripType
  /** Clock minutes, sign-in station time (not used for intl-xl). */
  signIn: number
  /**
   * Minutes: sign-in station time MINUS home base time; 0 when signing in at home base.
   * Used ONLY to pick the domestic band: hbtSignIn = mod1440(signIn - hbtOffset).
   */
  hbtOffset: number
  /** Ignored when the trip rule has askLastLeg false (domestic, domestic-long → 'domestic'). */
  lastLeg: LastLeg
  /** Minutes, scheduled flying time of the last leg (not used for intl-xl). */
  lastLegBlock: number
  /** Clock minutes, scheduled departure of the XL flight (only for intl-xl). */
  departure: number
  /** Only for intl-mr: true → max 18:00. */
  fuelLanding: boolean
}

/** One row of the worked calculation shown on the result screen. */
export interface CalcStep {
  /** The '−' is U+2212 MINUS SIGN. */
  op: '' | '+' | '−' | '='
  label: string
  /** Formatted with formatClock / formatDuration. */
  value: string
  /** For clock rows: dayOffset of the absolute minutes; 0 for durations. */
  dayOffset: number
  /** CBA reference, '' when none. */
  ref: string
}

/** The answer: when the door must close, or why it cannot be worked out. */
export type DutydayResult =
  | {
      ok: true
      doorCloseBy: number
      clock: string
      dayOffset: number
      maxDuty: number
      steps: CalcStep[]
      notes: string[]
    }
  | { ok: false; error: 'block-too-long'; message: string }

const SIGN_IN_DAY_OFFSET = 0

/** Work out the latest door-close time for one duty period under the 2024 AA–APFA CBA. */
export function calculate(input: DutydayInput): DutydayResult {
  if (input.tripType === 'intl-xl') return calculateXl(input)

  const rule = findTripRule(input.tripType)
  const lastLeg: LastLeg = rule.askLastLeg ? input.lastLeg : 'domestic'
  const rel = release[lastLeg]

  let max: number
  let maxRef: string
  if (input.tripType === 'domestic') {
    const hbtSignIn = mod1440(input.signIn - input.hbtOffset)
    const band = findDomesticBand(hbtSignIn)
    max = band.max
    maxRef = `CBA 11.F.1, sign-in ${band.label} HBT`
  } else if (input.tripType === 'intl-mr' && input.fuelLanding) {
    max = MR_FUEL_LANDING_MAX
    maxRef = 'CBA 14.D.2.b'
  } else {
    max = fixedMax[input.tripType]
    maxRef = rule.maxRef
  }

  const latestRelease = input.signIn + max
  const latestBlockIn = latestRelease - rel.minutes
  const doorCloseBy = latestBlockIn - input.lastLegBlock

  if (doorCloseBy < input.signIn) {
    return {
      ok: false,
      error: 'block-too-long',
      message: 'The last leg is too long for this duty limit. Check the block time.',
    }
  }

  const steps: CalcStep[] = [
    {
      op: '',
      label: 'Sign-in',
      value: formatClock(input.signIn),
      dayOffset: SIGN_IN_DAY_OFFSET,
      ref: '',
    },
    {
      op: '+',
      label: `On-duty limit (${rule.short})`,
      value: formatDuration(max),
      dayOffset: 0,
      ref: maxRef,
    },
    {
      op: '=',
      label: 'Latest release',
      value: formatClock(latestRelease),
      dayOffset: dayOffset(latestRelease),
      ref: '',
    },
    {
      op: '−',
      label: 'Release after block-in',
      value: formatDuration(rel.minutes),
      dayOffset: 0,
      ref: rel.ref,
    },
    {
      op: '=',
      label: 'Latest block-in',
      value: formatClock(latestBlockIn),
      dayOffset: dayOffset(latestBlockIn),
      ref: '',
    },
    {
      op: '−',
      label: 'Last leg block time',
      value: formatDuration(input.lastLegBlock),
      dayOffset: 0,
      ref: '',
    },
    {
      op: '=',
      label: 'Door closed by',
      value: formatClock(doorCloseBy),
      dayOffset: dayOffset(doorCloseBy),
      ref: '',
    },
  ]

  const notes = buildNotes(input)

  return {
    ok: true,
    doorCloseBy,
    clock: formatClock(doorCloseBy),
    dayOffset: dayOffset(doorCloseBy),
    maxDuty: max,
    steps,
    notes,
  }
}

function calculateXl(input: DutydayInput): DutydayResult {
  const doorCloseBy = input.departure + XL_EXTENSION
  const steps: CalcStep[] = [
    {
      op: '',
      label: 'Scheduled departure',
      value: formatClock(input.departure),
      dayOffset: SIGN_IN_DAY_OFFSET,
      ref: '',
    },
    {
      op: '+',
      label: 'Extension over scheduled duty',
      value: formatDuration(XL_EXTENSION),
      dayOffset: 0,
      ref: 'CBA 14.D.4',
    },
    {
      op: '=',
      label: 'Door closed by',
      value: formatClock(doorCloseBy),
      dayOffset: dayOffset(doorCloseBy),
      ref: '',
    },
  ]
  return {
    ok: true,
    doorCloseBy,
    clock: formatClock(doorCloseBy),
    dayOffset: dayOffset(doorCloseBy),
    maxDuty: XL_EXTENSION,
    steps,
    notes: [],
  }
}

function findDomesticBand(hbtSignIn: number): DomesticBand {
  const band = domesticBands.find((b) =>
    b.from <= b.to
      ? hbtSignIn >= b.from && hbtSignIn <= b.to
      : hbtSignIn >= b.from || hbtSignIn <= b.to,
  )
  if (!band) throw new Error(`No domestic band for sign-in minute ${hbtSignIn}`)
  return band
}

function buildNotes(input: DutydayInput): string[] {
  const notes: string[] = []
  const hbtSignIn = mod1440(input.signIn - input.hbtOffset)
  if (input.tripType === 'domestic') {
    notes.push(
      'Crew Scheduling can offer a voluntary extension (VE) of up to 4:00, only electronically. You can say no. (CBA 11.O.1)',
    )
    if (input.hbtOffset !== 0) {
      notes.push(
        `The limit uses your sign-in time in home base time (${formatClock(hbtSignIn)} HBT). (CBA 11.F.2)`,
      )
    }
  } else if (input.tripType === 'intl-nr') {
    notes.push(
      'Crew Scheduling can offer a voluntary extension (VE) up to 20:00 on duty, only electronically. You can say no. (CBA 14.D.1.b)',
    )
  } else if (input.tripType === 'intl-mr') {
    notes.push('Over 16:00 on duty in actual operations pays 200%. (CBA 14.D.2.a)')
    if (!input.fuelLanding) {
      notes.push('An operational fuel landing changes the limit to 18:00. (CBA 14.D.2.b)')
    }
  } else if (input.tripType === 'intl-lr') {
    notes.push(
      'Crew Scheduling can offer a voluntary extension (VE) up to 19:00 on duty, only electronically. You can say no. (CBA 14.D.3.b)',
    )
  }
  return notes
}

function mod1440(minutes: number): number {
  return ((minutes % 1440) + 1440) % 1440
}
