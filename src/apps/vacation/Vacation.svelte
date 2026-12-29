<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import RefText from '../../shell/RefText.svelte'
  import { readGraduationDate } from '../payrate/graduation'
  import {
    columnOn,
    formatDay,
    formatMoney,
    ordinal,
    parseDate,
    payCents,
    RATES,
    yearOfService,
  } from '../payrate/rates'
  import {
    accrual,
    ACCRUAL_TABLE,
    bidDates,
    fillerDays,
    FILLER_MAX,
    nextBidYear,
    PAY_HOURS,
    probationEnds,
    rowYears,
    tableRow,
    vacationYear,
    vacationYearOn,
  } from './vacation'

  // Read each time the tool opens, so a graduation date set in Settings applies at once.
  const graduated = parseDate(readGraduationDate())
  const today = new Date()
  const thisYear = today.getFullYear()

  /** The days earned this calendar year, taken in the vacation year that starts next May. */
  const earned = graduated ? accrual(graduated, thisYear) : null
  const takeYear = vacationYear(thisYear + 1)

  /** The vacation year in force today, and the days earned for it (in the year before). */
  const nowYear = vacationYearOn(today)
  const now = graduated ? accrual(graduated, nowYear - 1) : null
  const nowRange = vacationYear(nowYear)

  const onProbation = graduated !== null && probationEnds(graduated) > today

  // The pay is at the rate when the vacation is taken (8.B.1): the rate on May 1 is an estimate.
  const payDay = takeYear.start
  const payYear = graduated ? yearOfService(graduated, payDay) : null
  const rate = payYear === null ? null : RATES[payYear - 1][columnOn(payDay)]
  const pay = earned && rate !== null ? payCents(earned.days * PAY_HOURS * 60, rate) : null

  const filler = earned ? fillerDays(earned.days) : 0

  const bidYear = nextBidYear(today)
  const bids = bidDates(bidYear)
  const bidFor = vacationYear(bidYear)

  const mineRow = earned ? tableRow(earned.completed) : -1
  const maxDays = ACCRUAL_TABLE[ACCRUAL_TABLE.length - 1].days

  const shortDay = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const month = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  const range = (r: { start: Date; end: Date }) => `${month(r.start)} – ${month(r.end)}`
  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  const years = (n: number) => `${n} ${n === 1 ? 'year' : 'years'}`
</script>

<div class="vacation">
  {#if !graduated}
    <section class="notice" aria-labelledby="notice-title">
      <p class="notice-title" id="notice-title">Add your graduation date to see your vacation</p>
      <p>Vacation then finds your years of service. Until then, see the table below.</p>
      <a class="notice-link" href="#/settings/pay-rate">
        Add in Settings <Glyph name="chevronRight" size={16} />
      </a>
    </section>
  {:else if graduated > today}
    <section class="notice" aria-labelledby="notice-title">
      <p class="notice-title" id="notice-title">Your graduation date is after today</p>
      <p>Vacation accrual starts from {formatDay(graduated)}.</p>
    </section>
  {/if}

  {#if earned}
    <section class="banner" aria-label="Vacation for {range(takeYear)}" aria-live="polite">
      <span class="banner-label">Vacation for {range(takeYear)}</span>
      <span class="banner-value">
        {earned.days}<span class="unit">{earned.days === 1 ? 'day' : 'days'}</span>
      </span>
      <span class="banner-note">
        {years(earned.completed)} of service by Dec 31 · {days(earned.rate)} a year
      </span>
      {#if earned.months < 12}
        <span class="banner-note">
          Prorated: {earned.months} of 12 months, to the nearest day.
        </span>
      {/if}
      <span class="banner-note">
        Earned in {thisYear}. Bid in early {thisYear + 1}.
      </span>
    </section>
    {#if onProbation}
      <p class="group-note">
        <RefText
          text="Vacation accrues after probation ends on {formatDay(
            probationEnds(graduated!),
          )} (CBA 8.A.1, CBA 21.A.1)."
        />
      </p>
    {/if}
  {/if}

  {#if now}
    <h2 class="group-title" id="now-title">This vacation year</h2>
    <section class="card" aria-labelledby="now-title">
      <div class="row">
        <span class="what">{range(nowRange)}</span>
        <span class="num">{days(now.days)}</span>
      </div>
    </section>
    <p class="group-note">
      The days you earned in {nowYear - 1}, to take until {formatDay(nowRange.end)}.
    </p>
  {/if}

  {#if earned && rate !== null && pay !== null && payYear !== null}
    <h2 class="group-title" id="pay-title">
      Vacation pay <span class="estimate">Estimate</span>
    </h2>
    <section class="card sum" aria-labelledby="pay-title">
      <div class="row">
        <span class="op" aria-hidden="true"></span>
        <span class="what">Days earned in {thisYear}</span>
        <span class="num">{earned.days}</span>
      </div>
      <div class="row">
        <span class="op" aria-hidden="true">×</span>
        <span class="what">Hours a day</span>
        <span class="num">{PAY_HOURS}:00</span>
      </div>
      <div class="row">
        <span class="op" aria-hidden="true">×</span>
        <span class="what">Hourly rate</span>
        <span class="num">{formatMoney(rate)}</span>
      </div>
      <div class="row result">
        <span class="op" aria-hidden="true">=</span>
        <span class="what">Pay before taxes</span>
        <span class="money">{formatMoney(pay)}</span>
      </div>
    </section>
    <p class="group-note">
      <RefText
        text="Your rate on {formatDay(payDay)} ({ordinal(
          payYear,
        )} year), when this vacation year starts: the pay uses your rate when you take the days, so vacation after your anniversary pays more. Each day pays 4:00. It credits 4:00 in a block of 7 or more days, and 3:30 in a shorter block (CBA 8.B.1). Premium pay is not in it (CBA 8.B.2)."
      />
    </p>

    <h2 class="group-title" id="filler-title">Filler days</h2>
    <section class="card" aria-labelledby="filler-title">
      <div class="row">
        <span class="what">You can hold as filler days</span>
        <span class="num">up to {days(filler)}</span>
      </div>
    </section>
    <p class="group-note">
      <RefText
        text="20% of the days you earn, to the nearest day, {FILLER_MAX} days at most. You take them in the next vacation year, in the monthly filler day bid (CBA 8.E). Filler days that you do not use by the end of the vacation year are paid at 4:00 each."
      />
    </p>
  {/if}

  <h2 class="group-title" id="bid-title">Vacation bid {bidYear}</h2>
  <section class="card" aria-labelledby="bid-title">
    <ul class="dates">
      {#each bids as b (b.what)}
        <li
          class={[
            'row',
            {
              past:
                b.date !== null &&
                b.date < new Date(today.getFullYear(), today.getMonth(), today.getDate()),
            },
          ]}
        >
          <span class="date">{b.date ? `by ${shortDay(b.date)}` : 'Jan'}</span>
          <span class="what">{b.what}</span>
        </li>
      {/each}
    </ul>
  </section>
  <p class="group-note">
    <RefText
      text="For the vacation year {range(bidFor)}, with the days earned in {bidYear -
        1}. These are the latest dates in the contract: the company sets the real dates each year, and they are often earlier (in 2026 the primary round closed on Feb 25). Days that are not bid are assigned by the company (CBA 8.C.4). After the annual bid, you can rebid vacation each month (CBA 8.C.6)."
    />
  </p>

  <h2 class="group-title" id="more-title">Good to know</h2>
  <section class="card" aria-labelledby="more-title">
    <ul class="facts">
      <li>
        <RefText
          text="VEX days: with 7 or more vacation days in a row, you can add up to 4 days off before or after them. They have no pay or credit (CBA 10.D.13.d.51)."
        />
      </li>
      <li>
        To see the months you accrued, open HISK/L in Crew Portal (the AAC SK/VC column), or the
        Accrual tab in VMS.
      </li>
    </ul>
  </section>

  <h2 class="group-title" id="table-title">
    Vacation accrual <a class="ref" href="#/cba/8.A">CBA 8.A</a>
  </h2>
  <section class="card chart" aria-labelledby="table-title">
    <ul class="bars">
      {#each ACCRUAL_TABLE as r, i (r.from)}
        <li class={['bar-row', { mine: i === mineRow }]}>
          <span class="years">
            <span class="visually-hidden">Years of service: </span>{rowYears(i)}
          </span>
          <span class="track" aria-hidden="true">
            <span class="bar" style:width="{(r.days / maxDays) * 100}%"></span>
          </span>
          <span class="days">{days(r.days)}</span>
          {#if i === mineRow}<span class="visually-hidden">(you)</span>{/if}
        </li>
      {/each}
    </ul>
  </section>
  <p class="group-note">
    Days a year by the years of service completed{mineRow >= 0 ? '. Your row is marked' : ''}. A
    year with less than 12 active months is prorated. A month counts with 15 or more active days.
  </p>
</div>

<style>
  .vacation {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
  }

  .notice {
    display: grid;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .notice-title {
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink);
  }

  .notice-link {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    margin: -6px 0 -10px;
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--tint);
    text-decoration: none;
  }

  /* The answer: the days earned this year, big. */
  .banner {
    display: grid;
    gap: 2px;
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, var(--tint) 12%, var(--card));
    color: var(--ink);
  }

  .banner-label {
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink-2);
  }

  .banner-value {
    font-size: var(--fs-answer);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    color: var(--tint);
  }

  .unit {
    margin-left: 6px;
    font-size: var(--fs-body);
    font-weight: 600;
    letter-spacing: 0;
    color: var(--ink-2);
  }

  .banner-note {
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .group-title {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .ref {
    margin-left: auto;
    color: var(--tint);
    text-transform: none;
    letter-spacing: 0;
    text-decoration: none;
  }

  /* The amber pill, as on the HI1 pay estimate. */
  .estimate {
    padding: 2px 8px;
    border-radius: 999px;
    background: color-mix(in srgb, #c27c00 18%, var(--card));
    color: color-mix(in srgb, #c27c00 75%, var(--ink));
    font-size: var(--fs-caption);
    font-weight: 700;
    text-transform: none;
    letter-spacing: 0;
  }

  .card {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-variant-numeric: tabular-nums;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 32px;
    font-size: var(--fs-body);
    color: var(--ink);
  }

  .what {
    flex: 1;
    min-width: 0;
  }

  .num {
    font-weight: 600;
  }

  .op {
    flex: none;
    width: 1.2em;
    font-size: var(--fs-title);
    font-weight: 500;
    line-height: 1;
    color: var(--ink-2);
  }

  .result {
    padding-top: var(--space-3);
    border-top: 1.5px solid var(--separator);
    font-weight: 600;
  }

  .money {
    font-size: var(--fs-title);
    font-weight: 700;
    color: var(--tint);
  }

  .dates {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .date {
    flex: none;
    width: 5.4em;
    font-weight: 600;
  }

  .row.past {
    color: var(--ink-2);
  }

  .facts {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: var(--space-1) 0 var(--space-1) 1.1em;
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink);
  }

  /* The CBA table as bars: the length is the days a year, your row in the tint. */
  .bars {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .bar-row {
    display: grid;
    grid-template-columns: 3.2em 1fr 4.4em;
    align-items: center;
    gap: var(--space-2);
    min-height: 28px;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .years {
    font-weight: 600;
  }

  .track {
    height: 12px;
    border-radius: 999px;
    background: var(--field);
    overflow: hidden;
  }

  .bar {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: color-mix(in srgb, var(--tint) 45%, var(--field));
  }

  .days {
    text-align: right;
  }

  .bar-row.mine {
    color: var(--tint);
    font-weight: 700;
  }

  .bar-row.mine .bar {
    background: var(--tint);
  }

  .group-note {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }
</style>
