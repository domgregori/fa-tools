<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import RefText from '../../shell/RefText.svelte'
  import { readGraduationDate } from '../payrate/graduation'
  import { columnOn, formatMoney, parseDate, RATES, yearOfService } from '../payrate/rates'
  import { DETAILS, FAQS } from './info'
  import { LAST_YEAR, PERIOD_NAMES, upcoming, type Day, type Period } from './days'

  const today = new Date()
  const todayKey = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
  const periods = upcoming(today)
  const graduated = parseDate(readGraduationDate())

  const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-US', o)
  const range = (p: Period) =>
    `${fmt(p.start, { month: 'short', day: 'numeric' })} – ${fmt(p.end, { month: 'short', day: 'numeric', year: 'numeric' })}`
  const yearLabel = (p: Period) =>
    p.end.getFullYear() === p.year
      ? String(p.year)
      : `${p.year}–${String(p.end.getFullYear()).slice(2)}`

  /** Empty cells before the first day, so each day sits under its weekday. */
  const lead = (p: Period) => p.days[0].date.getDay()

  const isNow = (p: Period) =>
    todayKey >= p.start.getTime() && todayKey <= p.days[p.days.length - 1].date.getTime()

  /** Double pay an hour on the first Holiday Day of a period: base rate + 100% (CBA 3.K.1). */
  function doubleRate(p: Period): number | null {
    const first = p.days.find((d) => d.holiday)
    if (!graduated || !first) return null
    const year = yearOfService(graduated, first.date)
    return year === null ? null : RATES[year - 1][columnOn(first.date)] * 2
  }

  function label(d: Day): string {
    const parts = [fmt(d.date, { weekday: 'long', month: 'long', day: 'numeric' })]
    if (d.critical) parts.push('critical period')
    if (d.holiday) parts.push(`${d.holiday}, double pay`)
    if (d.date.getTime() === todayKey) parts.push('today')
    return parts.join(', ')
  }
</script>

<div class="holidays">
  <ul class="legend" aria-label="Key">
    <li><span class="swatch critical" aria-hidden="true"></span>Critical period</li>
    <li><span class="swatch double" aria-hidden="true">2×</span>Holiday pay (double)</li>
  </ul>

  <h2 class="group-title" id="h-periods">In date order, to {LAST_YEAR}</h2>
  <ul class="periods" aria-labelledby="h-periods">
    {#each periods as p (p.kind + p.year)}
      {@const rate = doubleRate(p)}
      {@const holidays = p.days.filter((d) => d.holiday)}
      <li class={['period', { now: isNow(p) }]}>
        <div class="head">
          <h3 class="name">{PERIOD_NAMES[p.kind]} {yearLabel(p)}</h3>
          {#if isNow(p)}<span class="now-tag">Now</span>{/if}
          <span class="range">{range(p)}</span>
          <span class="points">+1 incentive point</span>
        </div>

        <div class="cal" role="list" aria-label="Days of {PERIOD_NAMES[p.kind]} {yearLabel(p)}">
          {#each WEEKDAYS as w, i (i)}<span class="wd" aria-hidden="true">{w}</span>{/each}
          {#each Array(lead(p)).keys() as i (i)}<span class="blank" aria-hidden="true"
            ></span>{/each}
          {#each p.days as d (d.date.getTime())}
            <span
              role="listitem"
              class={[
                'cell',
                {
                  critical: d.critical,
                  double: d.holiday,
                  today: d.date.getTime() === todayKey,
                },
              ]}
              aria-label={label(d)}
            >
              <span class="num" aria-hidden="true">{d.date.getDate()}</span>
              {#if d.holiday}<span class="x" aria-hidden="true">2×</span>{/if}
            </span>
          {/each}
        </div>

        {#if holidays.length > 0}
          <ul class="pay-days" aria-label="Holiday pay days">
            {#each holidays as d (d.date.getTime())}
              <li>
                <span class="x-tag" aria-hidden="true">2×</span>
                <span class="when">
                  {fmt(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                </span>
                <span class="what">
                  {d.holiday}{#if !d.critical}<span class="out">
                      &nbsp;· not in the critical period
                    </span>{/if}
                </span>
              </li>
            {/each}
          </ul>
          {#if rate !== null}
            <p class="rate">Holiday pay: <strong>{formatMoney(rate)}</strong> an hour for you</p>
          {/if}
        {:else}
          <p class="no-pay">No holiday pay days. July 4 is not a Holiday Day.</p>
        {/if}
      </li>
    {/each}
  </ul>

  <h2 class="group-title">How it works</h2>
  <div class="notes">
    <p>
      <strong>Incentive point.</strong> Work all your assignments (sequences, standby, RAPs and special
      assignments) on the days of a critical period, with no absences or removals, and you get 1 incentive
      point. It takes away a future attendance point. You can get up to 3 a year, and they do not expire.
    </p>
    <p>
      <strong>Sick in a critical period</strong> adds 1 point to the sick event, unless a medical leave
      was approved before the bid period for that month.
    </p>
    <p>
      <strong>Holiday pay.</strong>
      <RefText
        text="Flying on a Holiday Day pays 100% over your base hourly rate, for the greater of scheduled or actual hours. A leg counts when its departure or arrival (local time) touches the day. For Reserves it is paid above guarantee. Premiums such as Lead or International do not double (CBA 3.K)."
      />
    </p>
    <p class="source">
      <RefText
        text="Critical periods and incentive points: Attendance & Performance Policy (October 2025). The company can change it. Holiday Days: CBA 3.K.1."
      />
    </p>
  </div>

  <h2 class="group-title" id="h-more">More info</h2>
  <section class="more" aria-labelledby="h-more">
    <h3 class="more-title">Additional details</h3>
    <ul class="details">
      {#each DETAILS as d, i (i)}
        <li><RefText text={d} /></li>
      {/each}
    </ul>

    <h3 class="more-title">Holiday Pay FAQs</h3>
    <div class="faqs">
      {#each FAQS as f, i (i)}
        <details class="faq">
          <summary>
            <span>{f.q}</span>
            <Glyph name="chevronRight" size={14} />
          </summary>
          <p><RefText text={f.a} /></p>
        </details>
      {/each}
    </div>
    <p class="source">
      Taken from <a
        href="https://www.apfa.org/resources/pay/pay-types/#holiday"
        target="_blank"
        rel="noopener noreferrer"
      >
        apfa.org
      </a>.
    </p>
  </section>
</div>

<style>
  .holidays {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
    /* Double pay: an orange from the app icon palette, dark enough for text in light mode. */
    --double: #b85a00;
    --double-bg: rgb(255 159 10 / 0.2);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .holidays {
      --double: #ffb340;
      --double-bg: rgb(255 159 10 / 0.22);
    }
  }

  :global(:root[data-theme='dark']) .holidays {
    --double: #ffb340;
    --double-bg: rgb(255 159 10 / 0.22);
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0 var(--space-4);
    padding: 0;
    list-style: none;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }

  .swatch {
    display: inline-grid;
    place-items: center;
    width: 26px;
    height: 22px;
    border-radius: 6px;
    font-size: var(--fs-caption);
    font-weight: 700;
  }

  .swatch.critical {
    background: color-mix(in srgb, var(--tint) 16%, transparent);
  }

  .swatch.double {
    background: var(--double-bg);
    color: var(--double);
  }

  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .periods {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .period {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
  }

  /* The period in progress: a full tint ring. */
  .period.now {
    box-shadow: inset 0 0 0 2px var(--tint);
  }

  .head {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 2px var(--space-2);
  }

  .name {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .now-tag {
    align-self: center;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--tint);
    color: #fff;
    font-size: var(--fs-caption);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .range {
    color: var(--ink-2);
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .points {
    margin-left: auto;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--tint);
  }

  /* A small calendar: each day under its weekday. */
  .cal {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 4px;
  }

  .wd {
    padding-bottom: 2px;
    text-align: center;
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .cell {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 1px;
    aspect-ratio: 1 / 0.86;
    border-radius: 10px;
    font-variant-numeric: tabular-nums;
    color: var(--ink-2);
  }

  .cell.critical {
    background: color-mix(in srgb, var(--tint) 14%, transparent);
    color: var(--ink);
  }

  .cell.double {
    background: var(--double-bg);
    color: var(--ink);
  }

  .cell.critical.double {
    background:
      linear-gradient(var(--double-bg), var(--double-bg)),
      color-mix(in srgb, var(--tint) 10%, transparent);
  }

  .cell.today {
    box-shadow: inset 0 0 0 2px var(--tint);
  }

  .num {
    font-size: var(--fs-body);
    font-weight: 600;
    line-height: 1.1;
  }

  /* "2×" under the number, so the two never touch. */
  .x {
    font-size: 10px;
    font-weight: 800;
    line-height: 1;
    color: var(--double);
  }

  .pay-days {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: var(--space-3) 0 0;
    border-top: 0.5px solid var(--separator);
    list-style: none;
    font-size: var(--fs-subhead);
  }

  .pay-days li {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  .x-tag {
    flex: none;
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--double-bg);
    color: var(--double);
    font-size: var(--fs-caption);
    font-weight: 800;
  }

  .when {
    flex: none;
    min-width: 6.6em;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .what {
    color: var(--ink-2);
  }

  .out {
    font-style: italic;
  }

  .rate,
  .no-pay {
    margin: 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .rate strong {
    color: var(--double);
    font-variant-numeric: tabular-nums;
  }

  .notes {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-size: var(--fs-subhead);
    line-height: 1.45;
    color: var(--ink-2);
  }

  .notes strong {
    color: var(--ink);
  }

  .more {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-size: var(--fs-subhead);
    line-height: 1.45;
    color: var(--ink-2);
  }

  .more-title {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 700;
    color: var(--ink);
  }

  .more-title:not(:first-child) {
    margin-top: var(--space-3);
  }

  .details {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding-left: 1.2em;
  }

  .details li::marker {
    color: var(--double);
  }

  .faqs {
    display: grid;
  }

  /* Each question is a 44px tap row with a turning chevron; the answer opens under it. */
  .faq {
    border-top: 0.5px solid var(--separator);
  }

  .faq:last-child {
    border-bottom: 0.5px solid var(--separator);
  }

  .faq summary {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 44px;
    padding: var(--space-2) 0;
    list-style: none;
    cursor: pointer;
    font-weight: 600;
    color: var(--ink);
    -webkit-tap-highlight-color: transparent;
  }

  .faq summary::-webkit-details-marker {
    display: none;
  }

  .faq summary :global(svg) {
    flex: none;
    margin-left: auto;
    color: var(--ink-2);
    transition: transform var(--dur-state) var(--ease-out);
  }

  .faq[open] summary :global(svg) {
    transform: rotate(90deg);
  }

  .faq summary:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 8px;
  }

  .faq p {
    margin: 0 0 var(--space-3);
  }

  @media (prefers-reduced-motion: reduce) {
    .faq summary :global(svg) {
      transition: none;
    }
  }

  .source {
    font-size: var(--fs-footnote);
  }
</style>
