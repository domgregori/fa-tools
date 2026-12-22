<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { readJSON, writeJSON } from '../../lib/storage'
  import { readGraduationDate } from './graduation'
  import {
    columnOn,
    EFFECTIVE,
    formatCredit,
    formatDay,
    formatMoney,
    nextChange,
    ordinal,
    parseCredit,
    parseDate,
    payCents,
    RATES,
    TOP_YEAR,
    yearOfService,
  } from './rates'

  const INPUT_KEY = 'pay-rate-input'

  /** The monthly guarantees in CBA 3.B.1 and 3.B.3, as quick values for the hours. */
  const GUARANTEES = [
    { hours: 71, name: 'Lineholder' },
    { hours: 75, name: 'Reserve' },
  ]

  // Read each time the tool opens, so a graduation date set in Settings applies at once.
  const graduated = parseDate(readGraduationDate())
  const today = new Date()
  const col = columnOn(today)
  const mine = graduated ? yearOfService(graduated, today) : null
  const next = nextChange(graduated, today)

  /** A rate chosen in the table: [year, column]. Null uses your rate from the graduation date. */
  let picked = $state<[number, number] | null>(null)
  let hours = $state(readJSON<{ hours?: string }>(INPUT_KEY, {}).hours ?? '')

  const year = $derived(picked?.[0] ?? mine)
  const column = $derived(picked?.[1] ?? col)
  const rate = $derived(year === null ? null : RATES[year - 1][column])
  const minutes = $derived(parseCredit(hours))
  const pay = $derived(rate !== null && minutes !== null ? payCents(minutes, rate) : null)

  const yearName = (y: number) => `${ordinal(y)}${y === TOP_YEAR ? '+' : ''} year`
  const columnName = (c: number) => formatDay(parseDate(EFFECTIVE[c])!)
  const shortDate = (c: number) => {
    const [y, m, d] = EFFECTIVE[c].split('-').map(Number)
    return `${m}/${d}/${String(y).slice(2)}`
  }

  $effect(() => {
    writeJSON(INPUT_KEY, { hours })
  })

  function pick(y: number, c: number) {
    picked = y === mine && c === col ? null : [y, c]
  }
</script>

<div class="pay">
  {#if !graduated}
    <section class="notice" aria-labelledby="notice-title">
      <p class="notice-title" id="notice-title">Add your graduation date to see your rate</p>
      <p>Pay Rate then finds your year of service. Until then, tap your rate in the table.</p>
      <a class="notice-link" href="#/settings/pay-rate">
        Add in Settings <Glyph name="chevronRight" size={16} />
      </a>
    </section>
  {/if}

  {#if rate !== null && year !== null}
    <section class="banner" aria-label="Hourly rate" aria-live="polite">
      <span class="banner-label">{picked ? 'Rate from the table' : 'Your rate'}</span>
      <span class="banner-value">{formatMoney(rate)}<span class="unit">/hour</span></span>
      <span class="banner-note">
        {yearName(year)} · rates from {columnName(column)}
      </span>
      {#if picked && mine !== null}
        <button type="button" class="link" onclick={() => (picked = null)}>Use my rate</button>
      {:else if !picked && next}
        <span class="banner-note">
          From {formatDay(next.date)}: {formatMoney(RATES[next.year - 1][next.col])}
          ({next.reason === 'year' ? `${yearName(next.year)}` : 'contract raise'})
        </span>
      {/if}
    </section>
  {/if}

  <h2 class="group-title" id="calc-title">Pay calculator</h2>
  <section class="calc" aria-labelledby="calc-title">
    <!-- The sum as it is worked out: hours × rate = pay. -->
    <div class="line hours-line">
      <label class="hours-label" for="pr-hours">
        <span class="op" aria-hidden="true"></span>
        <span class="what">Credit hours</span>
        <input
          id="pr-hours"
          class={['hours', { invalid: hours.trim() !== '' && minutes === null }]}
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0:00"
          enterkeyhint="done"
          bind:value={hours}
          aria-invalid={hours.trim() !== '' && minutes === null}
          aria-describedby="calc-note"
        />
      </label>
      <button
        type="button"
        class={['clear', { hidden: hours === '' }]}
        aria-label="Clear the credit hours"
        tabindex={hours === '' ? -1 : 0}
        onclick={() => {
          hours = ''
          document.getElementById('pr-hours')?.focus()
        }}
      >
        <Glyph name="clear" size={20} />
      </button>
    </div>
    <div class="quick" role="group" aria-label="Guarantee hours (CBA 3.B)">
      {#each GUARANTEES as g (g.hours)}
        <button
          type="button"
          class={['chip', { on: minutes === g.hours * 60 }]}
          onclick={() => (hours = `${g.hours}:00`)}
        >
          {g.hours}:00 <span class="chip-note">{g.name}</span>
        </button>
      {/each}
    </div>
    <div class="line">
      <span class="op" aria-hidden="true">×</span>
      <span class="what">Hourly rate</span>
      <span class="num">{rate === null ? '—' : formatMoney(rate)}</span>
    </div>
    <div class="line result" aria-live="polite">
      <span class="op" aria-hidden="true">=</span>
      <span class="what">Pay before taxes</span>
      <span class={['money', { none: pay === null }]}>{pay === null ? '—' : formatMoney(pay)}</span>
    </div>
  </section>
  <p class="group-note" id="calc-note">
    {#if hours.trim() !== '' && minutes === null}
      <strong class="error">Enter hours as 75:30 or 75.5.</strong>
    {:else if rate === null}
      Choose your rate in the table below, or add your graduation date in Settings.
    {:else if minutes !== null && pay !== null}
      {formatCredit(minutes)} × {formatMoney(rate)} an hour.
    {/if}
    The hourly rate only: premiums, per diem and guarantees are not in it.
  </p>

  <h2 class="group-title" id="table-title">
    Hourly rates <a class="ref" href="#/cba/3.A">CBA 3.A</a>
  </h2>
  <div class="table-wrap">
    <table aria-labelledby="table-title">
      <thead>
        <tr>
          <th scope="col" class="corner">Year</th>
          {#each EFFECTIVE.keys() as c (c)}
            <th scope="col" class={{ now: c === col }}>
              <span class="visually-hidden">From </span>{shortDate(c)}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each RATES as row, i (i)}
          <tr class={{ mine: i + 1 === mine }}>
            <th scope="row">{ordinal(i + 1)}{i + 1 === TOP_YEAR ? '+' : ''}</th>
            {#each row as cents, c (c)}
              <td class={{ now: c === col }}>
                <button
                  type="button"
                  class={['cell', { on: i + 1 === year && c === column }]}
                  aria-pressed={i + 1 === year && c === column}
                  aria-label="{yearName(i + 1)}, from {columnName(c)}: {formatMoney(cents)}"
                  onclick={() => pick(i + 1, c)}
                >
                  {(cents / 100).toFixed(2)}
                </button>
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="group-note">
    Dollars an hour for all credited hours. The column in force today is marked{mine !== null
      ? ', and your rate'
      : ''}. Tap a rate to use it for the pay above.
  </p>
</div>

<style>
  .pay {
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

  /* The answer: the rate, big, with the year and the column it comes from. */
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
    margin-left: 2px;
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

  .link {
    justify-self: start;
    min-height: 44px;
    margin: -6px 0 -10px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-body);
    font-weight: 600;
    cursor: pointer;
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

  /* The calculator: a card with the sum worked out line by line, as on a pay slip. */
  .calc {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-variant-numeric: tabular-nums;
  }

  .line {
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

  /* × and =: the operators of the sum, in a fixed column. */
  .op {
    flex: none;
    width: 1.2em;
    font-size: var(--fs-title);
    font-weight: 500;
    line-height: 1;
    color: var(--ink-2);
  }

  .hours-label {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    cursor: text;
  }

  /* Clears the hours: next to the field, hidden (not removed) when empty, so nothing moves. */
  .clear {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin: 0 -6px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
    transition: opacity var(--dur-state) var(--ease-out);
  }

  .clear.hidden {
    opacity: 0;
    pointer-events: none;
  }

  .clear:active {
    background: var(--field);
  }

  .clear:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  /* The one value to type: a large field, as the display of a calculator. */
  .hours {
    flex: none;
    width: min(6.2em, 48%);
    min-height: 52px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-title);
    font-weight: 700;
    text-align: right;
    caret-color: var(--tint);
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.08);
  }

  .hours::placeholder {
    color: var(--ink-2);
    font-weight: 500;
  }

  .hours:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .hours.invalid {
    box-shadow: inset 0 0 0 2px var(--illegal);
  }

  .quick {
    display: flex;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: calc(var(--space-1) * -1);
  }

  .chip {
    min-height: 36px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition: background-color var(--dur-state) var(--ease-out);
  }

  .chip-note {
    font-weight: 500;
    color: var(--ink-2);
  }

  .chip.on {
    background: color-mix(in srgb, var(--tint) 18%, var(--card));
    color: var(--tint);
  }

  .chip.on .chip-note {
    color: var(--tint);
  }

  .chip:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .num {
    font-weight: 600;
  }

  /* The total, under a rule, as the last line of a sum. */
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

  .money.none {
    color: var(--ink-2);
  }

  .group-note {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .error {
    display: block;
    color: var(--illegal);
  }

  /* The table scrolls sideways when the text is large; the year column stays in view. */
  .table-wrap {
    overflow-x: auto;
    border-radius: var(--radius-group);
    background: var(--card);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 0;
    text-align: right;
    white-space: nowrap;
  }

  thead th {
    padding: 10px 6px 8px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  thead th.now {
    color: var(--tint);
  }

  tbody th {
    position: sticky;
    left: 0;
    z-index: 1;
    padding: 0 4px 0 var(--space-3);
    background: var(--card);
    font-weight: 600;
    text-align: left;
    color: var(--ink-2);
  }

  .corner {
    position: sticky;
    left: 0;
    z-index: 1;
    padding-left: var(--space-3);
    background: var(--card);
    text-align: left;
  }

  tbody tr + tr th,
  tbody tr + tr td {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  /* The column in force today, and your row: a light tint, so the two cross at your rate. */
  td.now {
    background: color-mix(in srgb, var(--tint) 8%, transparent);
  }

  tr.mine th {
    color: var(--tint);
  }

  tr.mine td {
    background: color-mix(in srgb, var(--tint) 8%, transparent);
  }

  tr.mine td.now {
    background: color-mix(in srgb, var(--tint) 14%, transparent);
  }

  .cell {
    display: block;
    width: 100%;
    min-height: 40px;
    padding: 0 6px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .cell:active {
    background: var(--field);
  }

  .cell:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  /* The rate in use: your rate, or the one tapped. */
  .cell.on {
    border-radius: 8px;
    background: var(--tint);
    color: #fff;
    font-weight: 700;
  }
</style>
