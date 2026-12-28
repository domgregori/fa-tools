/**
 * An estimate of the pay of one HSS sequence, in cents. No DOM.
 * - Credit pay: PTL × the hourly rate (CBA 3.A).
 * - Red Flag: 50% more (FOS guide, APFA Pay Information).
 * - Boarding pay: boarding.ts (CBA 3.D).
 * - International pay (CBA 3.G): $3.75 an hour for every segment of an IPD sequence, operating or
 *   deadheading; $3.00 an hour flown on NIPD flights.
 * - Sit RIG (CBA 11.D.6), understaffing (CBA 3.F), per diem (CBA 4.A).
 */
import type { BoardingLeg } from './boarding'
import { flightTo, legScope, pairFlights } from './boarding'
import type { Hss, RigCheck } from './hss'
import { payCents } from '../payrate/rates'
import { PER_DIEM, UNDERSTAFFING, type PayLine } from './pay'

export const IPD_PAY = 375
export const NIPD_PAY = 300

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`
const hm = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`

/** Minutes for international pay: IPD sequence, all segments; else NIPD flights flown. */
export function internationalMinutes(hss: Hss): { minutes: number; ipd: boolean } {
  const ipd = hss.flags.includes('IPD')
  let minutes = 0
  for (const dp of hss.duties) {
    for (const { sked, act } of pairFlights(dp)) {
      const leg = act ?? sked!
      if (sked?.cancelled || act?.cancelled) continue
      const deadhead = !!(sked?.deadhead || act?.deadhead)
      const fly = act?.fly ?? sked?.fly ?? 0
      if (ipd) minutes += fly
      else if (!deadhead && legScope(leg.from, flightTo(dp, leg), false) === 'NIPD') minutes += fly
    }
  }
  return { minutes, ipd }
}

export interface SeqPay {
  pay: PayLine[]
  perDiem: PayLine[]
  total: number
}

/**
 * `rate`: cents an hour, or null. `column`: the CBA 3.A column (for the per diem rate).
 * `boarding`: the flights of boardingLegs(hss). `check`: checkRigs(hss).
 */
export function seqPay(
  hss: Hss,
  rate: number | null,
  column: number,
  boarding: BoardingLeg[],
  check: RigCheck | undefined,
): SeqPay | null {
  if (!hss.total) return null
  const at = (minutes: number, cents: number | null) =>
    cents === null ? null : payCents(minutes, cents)
  const rateText = rate === null ? 'your rate' : dollars(rate)
  const pay: PayLine[] = []

  const ptl = hss.total.ptl
  pay.push({
    id: 'credit',
    label: 'Credit pay (PTL)',
    detail: `${hm(ptl)} × ${rateText}`,
    cents: at(ptl, rate),
  })

  if (hss.sources.redFlag)
    pay.push({
      id: 'red-flag',
      label: 'Red Flag (50% more)',
      detail: `${hm(ptl)} × half of ${rateText}`,
      cents: rate === null ? null : payCents(ptl, rate / 2),
    })

  const boardingMinutes = boarding.reduce((sum, l) => sum + l.minutes, 0)
  if (boardingMinutes > 0)
    pay.push({
      id: 'boarding',
      label: 'Boarding pay',
      detail: `${hm(boardingMinutes)} × half of ${rateText}`,
      cents: rate === null ? null : payCents(boardingMinutes, rate / 2),
    })

  const intl = internationalMinutes(hss)
  if (intl.minutes > 0) {
    const cents = intl.ipd ? IPD_PAY : NIPD_PAY
    pay.push({
      id: 'international',
      label: intl.ipd ? 'International pay (IPD)' : 'International pay (NIPD)',
      detail: `${hm(intl.minutes)} × ${dollars(cents)}`,
      cents: payCents(intl.minutes, cents),
    })
  }

  if (check && check.sitPay > 0)
    pay.push({
      id: 'sit',
      label: 'Sit RIG',
      detail: `${hm(check.sitPay)} × ${rateText}`,
      cents: at(check.sitPay, rate),
    })

  if ((hss.understaffing ?? 0) > 0)
    pay.push({
      id: 'understaffing',
      label: 'Understaffing',
      detail: `${hm(hss.understaffing!)} × ${dollars(UNDERSTAFFING)}`,
      cents: payCents(hss.understaffing!, UNDERSTAFFING),
    })

  // Per diem: D EXP and I EXP; else EXP; else TAFB (a sequence that has not flown yet).
  const [domestic, international] = PER_DIEM[column]
  const scopeRate = hss.scope === 'INT' ? international : domestic
  const scopeName = hss.scope === 'INT' ? 'International' : 'Domestic'
  const exp = (key: string) => hss.expenses.find((e) => e.key === key)?.value
  const perDiem: PayLine[] = []
  const d = exp('D EXP')
  const i = exp('I EXP')
  if (d !== undefined || i !== undefined) {
    if (d)
      perDiem.push({
        id: 'd-exp',
        label: 'Domestic per diem',
        detail: `${hm(d)} × ${dollars(domestic)}`,
        cents: payCents(d, domestic),
      })
    if (i)
      perDiem.push({
        id: 'i-exp',
        label: 'International per diem',
        detail: `${hm(i)} × ${dollars(international)}`,
        cents: payCents(i, international),
      })
  } else {
    const minutes = exp('EXP') ?? hss.total.tafb
    const from = exp('EXP') === undefined ? ' (from TAFB)' : ''
    if (minutes > 0)
      perDiem.push({
        id: 'exp',
        label: `${scopeName} per diem${from}`,
        detail: `${hm(minutes)} × ${dollars(scopeRate)}`,
        cents: payCents(minutes, scopeRate),
      })
  }

  const total = [...pay, ...perDiem].reduce((sum, l) => sum + (l.cents ?? 0), 0)
  return { pay, perDiem, total }
}
