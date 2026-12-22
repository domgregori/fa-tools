/**
 * More info for Holidays: the "Here are some additional details" list and the "Holiday Pay FAQs"
 * from the APFA Pay Types page (Holiday Pay). The words are APFA's; only the quote marks are fixed.
 * Contract references ("CBA 10.P") become links on the page.
 */

export const DETAILS: string[] = [
  'Holiday Pay is only paid for the flight legs that touch the designated holidays. Holiday pay does not apply to the entire sequence unless each leg touches a holiday.',
  'If the departure or arrival of the leg (local station time) touches the holiday, you will be paid the holiday pay for that leg.',
  '“Flown” hours are block hours. Eligible hours are those scheduled within a flight leg that touches the holiday. Deadheads are credited block hours and, as such, are eligible for holiday pay.',
  'It is important to note that paid and credited hours as a result of duty, trip or minimum day rigs are not eligible for the holiday premium.',
  'ODAN Exception: Hours flown as a scheduled On-Duty All Night (ODAN) sequence in a single duty period that touches a holiday will be eligible for the holiday pay. This means that if you are on an ODAN that touches a holiday, you will be eligible for the holiday premium for the block hours flown on both legs of the sequence.',
  'Holiday pay is based on scheduled or actual. This means you will be paid the holiday premium on the greater of scheduled or actual flying time.',
  'If you were not originally scheduled to fly on the holiday, but as a result of a reschedule or an early or late departure/arrival the leg(s) flown now touch the holiday, you will be eligible for the holiday premium.',
  'Updated in 2024 CBA: If you were originally scheduled to fly on a holiday, but as a result of an early or late departure/arrival the leg(s) flown no longer touch the holiday, you will still receive the holiday premium.',
  'Updated in 2024 CBA: Flight Attendants serving airport standby and do no flying will be eligible for holiday pay. Standby hours within a shift that touch the holiday will be eligible. This means that if your standby crosses over midnight of the holiday, you are eligible for holiday pay for all standby hours on that shift.',
  'Updated in 2024 CBA: If you serve airport standby on a holiday and are assigned flying on the holiday day, only the flight hours touching the holiday are eligible for holiday pay. If you serve airport standby on a holiday and are assigned flying that departs on a non-holiday, you will be eligible for holiday pay for the standby hours only.',
  'Since holiday pay is based on hours “flown”, flights or trips that cancel or are removed will not be paid the holiday premium. This includes hours that are paid based on pay protections provided in the CBA.',
  'Flight Attendants who have a report/no fly event on a holiday will be eligible for the holiday premium on any applicable call out pay.',
  'For Last Live Leg Swaps (CBA 10.P), the Flight Attendant originally scheduled to work the flight will be eligible for holiday pay for the leg if it meets the above criteria.',
  'Holiday pay will not apply to CBA premiums such as Lead, Galley, International, Speaker, etc.',
  'Holiday pay has no perfect attendance component; you just need to fly on the applicable holiday.',
]

export const FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'I have a flight departing on a holiday, but it arrives on a non-holiday. Do I get the Holiday Pay for the entire flight leg or just the hours that are on the holiday? — or — I have a flight departing on a non-holiday, but it arrives on a holiday. Do I get the Holiday Pay for the entire flight leg or just the hours that are on the holiday?',
    a: 'You will get Holiday Pay for the entire flight leg that touches a holiday. To be eligible for Holiday Pay, either the departure of the leg (based on local station time) or the arrival of the leg (based on local station time) must touch the holiday.',
  },
  {
    q: 'My flight is scheduled to depart on the holiday but is delayed and will now be departing on a non-holiday. Do I still get holiday pay because the leg was originally scheduled to touch the holiday?',
    a: 'Yes. If your flight was originally scheduled to touch the holiday but as a result of a delay is no longer departing on the holiday, you will still receive holiday pay for the flight leg flown.',
  },
  {
    q: 'My flight was scheduled to arrive on a holiday, but I arrived early and the flight no longer touches the holiday. Do I still get holiday pay because the leg was originally scheduled to touch the holiday?',
    a: 'Yes. If your flight was originally scheduled to touch the holiday but as a result of an early arrival no longer touches the holiday, you will still receive holiday pay for the flight leg flown.',
  },
  {
    q: 'I am scheduled to deadhead on a holiday. Will I get Holiday Pay for the deadhead leg?',
    a: 'Yes. Holiday Pay is paid on all flown hours on a leg touching a holiday, including deadheads.',
  },
  {
    q: 'I want to “no-show” for my deadhead on a holiday, will I get the Holiday Pay if I no-show?',
    a: 'Yes. You are eligible for Holiday Pay for a “no-show” deadhead. CBA 16 states that you will be paid for a scheduled deadhead as if you had flown the deadhead.',
  },
  {
    q: 'I have a Red Flag trip that touches a holiday. Will I get both Red Flag and Holiday Pay?',
    a: 'Yes. You will get the applicable Holiday Pay in addition to the Red Flag pay.',
  },
  {
    q: 'Do I have to have perfect attendance throughout the holiday periods to qualify for Holiday Pay?',
    a: 'No. Holiday Pay has no “perfect attendance” components; you just need to fly on the designated holiday(s).',
  },
  {
    q: 'Why are the paid holidays different than the attendance critical periods?',
    a: 'Paid holidays are completely separate from management’s Attendance Policy. The Holiday Pay incentive is provided for in the 2024 CBA. Critical periods associated with attendance and banked points are Company policy. Management has not communicated a change to the attendance policy.',
  },
  {
    q: 'I am a reserve on a RAP and don’t end up being awarded/assigned a trip or standby during my RAP. Am I eligible for holiday pay for my RAP?',
    a: 'No. You are not eligible for holiday pay for a RAP if you do no flying or do not serve a standby on the holiday.',
  },
  {
    q: 'When will I be paid the Holiday Pay?',
    a: 'The process for calculating holiday pay has been automated. Holiday pay will be included in the contractual month the trip is completed. This means holiday pay will pay out on the mid-month paycheck the month following the completion of the trip.',
  },
]
