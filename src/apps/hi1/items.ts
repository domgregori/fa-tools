/**
 * What the HI1 words mean, only as the sources say:
 * - APFA "Pay Information" (the Pay/Assignment Types table): line items, when they show, when to
 *   send a Direct Connect claim.
 * - APFA "Pay Guarantees (RIGs)": GUARPREM, SIT TIME, ABVG SIT, PPROJ.
 * - The AA FOS guide (24 Oct 2018): the header fields, the columns, the flight letters, the codes.
 * - The CBA: RSVCOT (12.N), ASG (12.L).
 * A word that is not here shows on the screen as it is, with no meaning.
 */

/** A pay line item on a day of the HI1. */
export interface ItemInfo {
  title: string
  /** What it is, in one or two sentences. */
  meaning: string
  /** When it shows on the HI1. */
  when?: string
  /** When to send a Direct Connect claim, or what to do. */
  claim?: string
}

/** Line items by the word on the HI1. The longest match wins (RANDOM A before RANDOM). */
export const ITEMS: Record<string, ItemInfo> = {
  GUARPREM: {
    title: 'Pay protection (GUARPREM)',
    meaning:
      'Pay added to bring your pay up to a guarantee. Example: the 5-hour minimum day after a return to the gate and a cancellation.',
  },
  'GUAR PREM': {
    title: 'Pay protection (GUAR PREM)',
    meaning:
      'Pay added to bring your pay up to a guarantee. Callout pay and settlement protection can show this way.',
  },
  'PD PROJ': {
    title: 'Callout pay, mid-sequence, or settlement protection',
    meaning: 'Callout pay in the middle of a sequence, or settlement agreement protection.',
    when: 'Callout pay: the next business day. Settlement protection: at closeout.',
    claim: 'Settlement protection: after payroll closeout on the 8th of the next month.',
  },
  CALLOUT: {
    title: 'Callout pay, at sequence start',
    meaning:
      'You reported but did no flying in the duty period. Paid at 1 hour for each 2 hours on duty, or 3 hours, whichever is more (CBA 11.D.3).',
    when: 'The same day, after Crew Scheduling releases you.',
    claim:
      'The report sequence must show with add code 25 and your sign-in and release times. If it does not, call Crew Scheduling.',
  },
  HLDGTME: {
    title: 'Holding time',
    meaning: 'Pay for holding time.',
    when: '3 to 5 business days after you submit the claim.',
    claim: 'Submit a holding claim in Direct Connect or FOS immediately after the event.',
  },
  GRDTME: {
    title: 'Ground time (stay late)',
    meaning: 'Pay for ground time, from a stay-late claim.',
    when: 'Worked on Mondays, Wednesdays and Fridays, 3 to 5 business days after you submit.',
    claim: 'Submit a stay-late claim in Direct Connect or FOS immediately after the event.',
  },
  INTOVRDE: {
    title: 'International override (non-IPD)',
    meaning: 'The international override for a non-IPD sequence.',
    when: 'All entries should be in by closeout.',
    claim: 'After payroll closeout on the 8th of the next month.',
  },
  IPDOVRDE: {
    title: 'IPD override',
    meaning: 'The International Premium Destination (IPD) override.',
    when: 'All entries should be in by closeout.',
    claim: 'After payroll closeout on the 8th of the next month.',
  },
  'LE PAY': {
    title: 'Location delay incentive (LE)',
    meaning: 'The location delay incentive.',
    when: 'Worked every Monday and Friday, but not on holidays. It should show 5 to 7 business days after the sequence ends.',
    claim: '8 or more days after the sequence ends.',
  },
  LEABVGUA: {
    title: 'Location delay incentive, above guarantee',
    meaning: 'The location delay incentive (LE), on a sequence above the guarantee.',
    when: 'Worked every Monday and Friday, but not on holidays. It should show 5 to 7 business days after the sequence ends.',
    claim: '8 or more days after the sequence ends.',
  },
  PP: {
    title: 'Position premium',
    meaning:
      'Premium for the Purser, Lead, Aft or Galley position, with the hourly rate (for example “PP 2.50”).',
    when: 'The total hours are added as a line item by closeout.',
    claim: 'After payroll closeout on the 8th of the next month.',
  },
  'RANDOM A': {
    title: 'Random alcohol test',
    meaning: 'Pay for a random alcohol test.',
    when: 'When the Drug and Alcohol team processes it.',
  },
  RANDOM: {
    title: 'Random drug test',
    meaning: 'Pay for a random drug test.',
    when: 'When the Drug and Alcohol team processes it.',
  },
  'RED FLAG': {
    title: 'Red flag sequence',
    meaning: 'An additional 50% for a red flag sequence.',
    when: 'When the sequence is complete.',
    claim: '3 to 5 days after the sequence ends.',
  },
  TRNG: {
    title: 'Training pay',
    meaning:
      'Training hours (instructor-led and web-based). Training expenses show in MISC EXP in the header.',
    when: 'Instructor-led: when the training sequence is complete in FOS. Online: at closeout.',
    claim: 'After payroll closeout on the 8th of the next month.',
  },
  UNDERSTAFF: {
    title: 'Understaffing pay',
    meaning:
      'Understaffing pay on a carryover sequence. On other sequences, an “S” shows before the flight number (for example S101).',
    when: 'Within 7 days after the sequence ends, and no later than closeout.',
    claim: 'If it is not there after closeout, send a Direct Connect claim.',
  },
  'VE PAY': {
    title: 'Voluntary extension (VE)',
    meaning:
      'An additional 100% for a voluntary extension. The leg shows the add code VE. Position premium, and for international flying the override, are added as line items.',
    when: 'Entered during closeout.',
    claim: 'If the leg does not show VE right away, contact Crew Tracking.',
  },
  'SIT TIME': {
    title: 'Sit RIG (Lineholder)',
    meaning:
      '1 minute of pay for each 2 minutes of sit after the first 2:30 (CBA 11.D.6). It counts in PPROJ and does not change your TTS max.',
    when: 'At the end of the month, before closeout. You find it on the HI2, not the HI1.',
    claim: 'If it is wrong, send a Direct Connect claim.',
  },
  'ABVG SIT': {
    title: 'Sit RIG (Reserve, day off)',
    meaning:
      'Sit RIG pay for a Reserve on a day off. It is paid above your Reserve guarantee and is not in PPROJ or RSVCOT.',
    claim: 'If it is wrong, send a Direct Connect claim.',
  },
}

/** The meaning of a line item, or undefined when the sources do not give one. */
export function itemInfo(name: string): ItemInfo | undefined {
  const word = name.trim().toUpperCase().replace(/\s+/g, ' ')
  const key = Object.keys(ITEMS)
    .filter((k) => word === k || word.startsWith(k + ' '))
    .sort((a, b) => b.length - a.length)[0]
  return key ? ITEMS[key] : undefined
}

/**
 * Header fields, from the AA FOS guide ("Monthly Schedule / HI1" and "HI1 Reserve Differences",
 * 24 Oct 2018), with the CBA where it says more. The others show with no meaning.
 */
export const HEADER_INFO: Record<string, { title: string; meaning: string }> = {
  SC: { title: 'SC', meaning: 'Not in use.' },
  NWAV: { title: 'No waiver', meaning: 'You have no waiver on file.' },
  DO: {
    title: 'Days off',
    meaning:
      'The number of calendar days off. A W after the number means you waived below 11 (07W: 7 days off, waived).',
  },
  PROJ: {
    title: 'Projected credit',
    meaning: 'For a Lineholder, your total credit hours for the month.',
  },
  GTD: { title: 'Flown to date', meaning: 'The hours flown to date.' },
  PPROJ: {
    title: 'Pay projection',
    meaning:
      'Your current pay projection, without Red Flag. It includes the part of a sequence that carries over into this month.',
  },
  PMAX: { title: 'Pay maximum', meaning: 'From your bid award: 100 or 115.' },
  'TTS MMAX': {
    title: 'TTS maximum',
    meaning: 'How many hours TTS or UBL can still award you.',
  },
  'MTHLY FLEX': {
    title: 'Monthly flex',
    meaning: 'Shows when the line average was flexed for the month (JCBA).',
  },
  ASG: {
    title: 'Assignments',
    meaning: 'The number of assignment clicks you got as a Reserve (CBA 12.L).',
  },
  SBY: { title: 'Standby', meaning: 'The number of standby clicks you got as a Reserve.' },
  RSVCOT: {
    title: 'Reserve calling out of time',
    meaning: 'How much time you have toward timing out as a Reserve (CBA 12.N).',
  },
  PNC: {
    title: 'Pay no credit',
    meaning: 'Time that is pay no credit. It is paid above your Reserve guarantee.',
  },
  'GUAR ORIG': { title: 'Reserve guarantee', meaning: 'The Reserve guarantee (75 hours).' },
  ADJ: {
    title: 'Adjusted guarantee',
    meaning: 'The Reserve guarantee after an adjustment for an unpaid absence.',
  },
  'D EXP': { title: 'Domestic expenses', meaning: 'In hours and minutes.' },
  'I EXP': { title: 'International expenses', meaning: 'In hours and minutes.' },
  'MISC EXP': {
    title: 'Misc and training expenses',
    meaning: 'In hours and minutes. Shows at closeout.',
  },
  'TTL EXP': { title: 'Total expenses', meaning: 'In hours and minutes.' },
  PREM: { title: 'PREM', meaning: 'Not in use (PREM Y and PREM 0.00).' },
  LANG: { title: 'Language pay', meaning: 'Language pay that is due to you.' },
  'U/S': { title: 'Understaffing', meaning: 'Understaffing pay.' },
  'H/G': { title: 'Holding and ground time', meaning: 'Holding or ground time pay.' },
  'AVBL SK': { title: 'Sick hours available', meaning: 'The sick hours you have.' },
  'SK USED MTD': { title: 'Sick used this month', meaning: 'Sick hours used this month.' },
  'TTL SK USED': { title: 'Sick used in total', meaning: 'Sick hours used in total.' },
  'SK M/U': { title: 'SK M/U', meaning: 'Not in use.' },
  'SK M/U MTD': { title: 'SK M/U MTD', meaning: 'Not in use.' },
  'SK RESTORAL': { title: 'SK RESTORAL', meaning: 'Not in use.' },
  LAST: {
    title: 'Last sequence',
    meaning: 'Your last sequence or sequences, for pay protection (sequence/day).',
  },
  LOCKED: {
    title: 'Locked',
    meaning: 'Your last sequence or sequences, for pay protection (sequence/day).',
  },
}

/** The table columns, from the FOS guide. */
export const COLUMN_INFO: Record<string, string> = {
  ST: 'Status: 61 is a Lineholder, 62 is a Reserve.',
  SKED: 'Scheduled flight time for the duty period.',
  STTL: 'Scheduled total flight time for the sequence.',
  ACT: 'Actual flight time for the duty period.',
  GRTR: 'The greater of actual or scheduled.',
  GTTL: 'Total flight time for the sequence.',
  AB: 'Adjusted base value of the sequence.',
  PT: 'Pay protection due (AB minus GRTR).',
}

/** Flight-number letters, from the FOS guide (D, C), APFA (S) and FAs (X). */
export const FLIGHT_MARK: Record<string, string> = {
  X: 'Removed',
  D: 'Deadhead',
  C: 'Cancelled',
  S: 'Understaffed',
}

/**
 * Add and removal codes, from the FOS guide table (a partial list). The Removal Codes data
 * (content/codes/codes.csv) says more; this is the short name for when it has no entry.
 */
export const FOS_CODES: Record<string, string> = {
  AW: 'ROTA award',
  RO: 'ROTA assigned',
  AR: 'ROTD award',
  RF: 'ROTD assigned',
  SB: 'Standby',
  OE: 'ETB',
  OR: 'Reserve ETB',
  TT: 'TTS',
  OT: 'TTS open time',
  VE: 'Voluntary extension',
  LE: 'Location delay',
  SK: 'Sick',
  US: 'Unpaid sick',
  PO: 'Personal',
  MC: 'Misconnect',
  TA: 'Training aircraft',
  TI: 'Training recurrent',
  TO: 'Training other',
  QI: 'Quals expired',
  RS: 'Reschedule',
  ES: 'Equipment sub',
  '7D': 'FAR illegal 7-day',
  XR: 'Cancellation',
  TM: 'Missed trip',
  FI: 'FAR illegal rest',
  RA: 'Reassigned',
}
