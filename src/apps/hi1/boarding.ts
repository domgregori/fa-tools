/**
 * Boarding pay of an HSS (CBA 3.D): each flight boarded pays half the hourly rate for its
 * on-board minutes, as pay no credit. The on-board minutes (CBA 11.M and 14.F):
 * - Domestic: 30 on a narrowbody of less than 161 seats; 35 on 161 seats or more, or a widebody.
 * - NIPD: 45. IPD: 50. A domestic segment of an international sequence uses 11.M.
 * No DOM.
 */
import type { DutyPeriod, Hss, HssLeg } from './hss'

export type LegScope = 'DOM' | 'NIPD' | 'IPD'

/**
 * IPD (CBA 14.B.2): Europe, Asia and Deep South America (and the Middle East, Africa and the
 * Pacific). Hawaii is IPD only when the route has the premium service: see HAWAII.
 */
export const IPD_AIRPORTS = new Set(
  (
    'LHR LGW MAN EDI GLA DUB SNN CDG NCE MAD BCN AGP PMI FCO MXP VCE NAP ATH AMS FRA MUC ' +
    'ZRH GVA LIS OPO PRG BUD KRK CPH ARN OSL HEL KEF BRU VIE TLV DOH AUH DXB CAI CMN ACC LOS ' +
    'NRT HND KIX ICN PVG PEK HKG TPE MNL BKK SIN DEL BOM SYD BNE AKL GRU GIG EZE SCL MVD CNF'
  ).split(' '),
)

/** NIPD (CBA 14.B.3): the other international cities. SJU is NIPD (CBA 14.E.1 example). */
export const NIPD_AIRPORTS = new Set(
  (
    'MEX CUN SJD PVR GDL MTY ZIH CZM MZT OAX MID BJX QRO TQO ACA HMO PBC SLP AGU CUU ' +
    'YYZ YUL YVR YYC YOW YHZ YEG YWG YQB ' +
    'SJU STT STX BQN PSE SXM ANU AUA BGI BDA BON CUR GCM KIN MBJ NAS ELH GGT MHH PLS POS ' +
    'PTP FDF PUJ SDQ STI POP LRM SKB SLU GND DOM EIS AXA SVD HAV VRA SNU HOG SCU CMW CFG ' +
    'BZE GUA SAL SAP TGU RTB LIR SJO MGA PTY BOG MDE CLO CTG BAQ UIO GYE LIM CCS GEO'
  ).split(' '),
)

export const HAWAII = new Set(['HNL', 'OGG', 'KOA', 'LIH'])

/** The scope of one flight. `ipd`: the HSS has the IPD line. */
export function legScope(from: string, to: string, ipd: boolean): LegScope {
  const both = [from, to]
  if (both.some((c) => IPD_AIRPORTS.has(c))) return 'IPD'
  if (ipd && both.some((c) => HAWAII.has(c))) return 'IPD'
  if (both.some((c) => NIPD_AIRPORTS.has(c))) return 'NIPD'
  return 'DOM'
}

/** The EQ codes of the HSS seen with a sure aircraft (the SEQ line had only that aircraft). */
export const EQ_CODES: Record<string, string> = { '83': '777', '45': '737' }

/** Domestic on-board minutes by aircraft (seats: A319 128, A320 150, A321 190, A321T 102, 737-800 172). */
const DOMESTIC_MINUTES: Record<string, number> = {
  '319': 30,
  '320': 30,
  '32T': 30,
  '321T': 30,
  '321': 35,
  '737': 35,
  '738': 35,
  '7M8': 35,
  '38M': 35,
  '767': 35,
  '777': 35,
  '772': 35,
  '77W': 35,
  '787': 35,
  '788': 35,
  '789': 35,
  '330': 35,
}

export interface BoardingLeg {
  day: number
  flight: string
  from: string
  to: string
  scope: LegScope
  minutes: number
  /** The aircraft used for a domestic flight ('777'), or ''. */
  aircraft: string
  /** False when the aircraft is not known: 35 minutes is a guess. */
  sure: boolean
}

/** Each flight once: the scheduled row, with the actual row that follows it. */
export function pairFlights(dp: DutyPeriod): Array<{ sked?: HssLeg; act?: HssLeg }> {
  const out: Array<{ sked?: HssLeg; act?: HssLeg }> = []
  for (const leg of dp.legs) {
    const last = out[out.length - 1]
    if (
      leg.kind === 'act' &&
      last?.sked &&
      !last.act &&
      last.sked.flight === leg.flight &&
      last.sked.day === leg.day
    )
      last.act = leg
    else out.push(leg.kind === 'act' ? { act: leg } : { sked: leg })
  }
  return out
}

/**
 * The city a flight was for. A return to the city it left (MIA-MIA, "AIR") was for the city of
 * the same flight's cancelled row.
 */
export function flightTo(dp: DutyPeriod, leg: HssLeg): string {
  if (leg.from !== leg.to) return leg.to
  return (
    dp.legs.find((l) => l.flight === leg.flight && l.from === leg.from && l.to !== leg.from)?.to ??
    leg.to
  )
}

/**
 * The flights that pay boarding: not deadheads, not cancelled (a cancelled flight pays only if it
 * was boarded, and the HSS does not show that).
 */
export function boardingLegs(hss: Hss): BoardingLeg[] {
  const ipd = hss.flags.includes('IPD')
  const out: BoardingLeg[] = []
  for (const dp of hss.duties) {
    for (const { sked, act } of pairFlights(dp)) {
      const leg = act ?? sked!
      if (sked?.deadhead || act?.deadhead || sked?.cancelled || act?.cancelled) continue
      const to = flightTo(dp, leg)
      const scope = legScope(leg.from, to, ipd)
      let minutes = scope === 'IPD' ? 50 : 45
      let aircraft = ''
      let sure = true
      if (scope === 'DOM') {
        aircraft = EQ_CODES[leg.equipment] ?? hss.equipment
        const known = DOMESTIC_MINUTES[aircraft]
        minutes = known ?? 35
        // A '320' sequence can fly the A319, A320 or A321 under other EQ codes.
        sure =
          leg.equipment in EQ_CODES ||
          (known !== undefined && !['319', '320', '321'].includes(hss.equipment))
      }
      out.push({
        day: leg.day,
        flight: leg.flight,
        from: leg.from,
        to: leg.to,
        scope,
        minutes,
        aircraft,
        sure,
      })
    }
  }
  return out
}
