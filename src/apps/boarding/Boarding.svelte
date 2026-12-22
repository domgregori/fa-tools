<script lang="ts">
  import { readAnswers, readJSON, saveAnswer, writeJSON } from '../../lib/storage'
  import { nextTimeOfDay } from '../../lib/countdown'
  import { formatClock, parseClock } from '../../lib/time'
  import RefText from '../../shell/RefText.svelte'
  import TimeField from '../../shell/TimeField.svelte'
  import { readGraduationDate } from '../payrate/graduation'
  import { columnOn, formatMoney, parseDate, RATES, yearOfService } from '../payrate/rates'
  import {
    boardingPayCents,
    boardingRule,
    reportMinutes,
    type Aircraft,
    type FlightType,
  } from './calc'

  const INPUT_KEY = 'boarding-input'
  const SOURCE = 'https://www.apfa.org/boarding-times/'

  interface Saved {
    type: FlightType
    aircraft: Aircraft
    departure: string
  }

  const saved = readJSON<Partial<Saved>>(INPUT_KEY, {})
  let type = $state<FlightType>(saved.type ?? 'domestic')
  let aircraft = $state<Aircraft>(saved.aircraft === 'under161' ? 'under161' : 'seats161')
  let departure = $state(saved.departure ?? '')

  const TYPES: Array<{ id: FlightType; label: string; desc: string }> = [
    {
      id: 'domestic',
      label: 'Domestic',
      desc: 'The 48 contiguous states, Alaska and Canada.',
    },
    {
      id: 'nipd',
      label: 'NIPD',
      desc: 'The Caribbean (with Nassau), Central America, Hawaii, Mexico, northern rim South America, San Juan.',
    },
    {
      id: 'ipd',
      label: 'IPD',
      desc: 'Europe, Asia, Deep South America (EZE, GIG, GRU, MVD, SCL).',
    },
  ]
  const AIRCRAFT: Array<{ id: Aircraft; label: string; desc: string }> = [
    { id: 'seats161', label: '161 seats or more', desc: 'A321 (not the A321T), 737, 777, 787.' },
    { id: 'under161', label: 'Fewer than 161 seats', desc: 'A319, A320, A321T.' },
  ]

  const rule = $derived(boardingRule(type, aircraft))
  const minutes = $derived(rule.minutes)
  const depMin = $derived(parseClock(departure))
  const onBoard = $derived(depMin === null ? null : depMin - minutes)
  const report = $derived(depMin === null ? null : depMin - reportMinutes(type))

  // Your rate today, from the graduation date in Settings (as in Pay Rate).
  const graduated = parseDate(readGraduationDate())
  const today = new Date()
  const year = graduated ? yearOfService(graduated, today) : null
  const rate = year === null ? null : RATES[year - 1][columnOn(today)]
  const pay = $derived(rate === null ? null : boardingPayCents(rate, minutes))

  const dayNote = (m: number) => (m < 0 ? ' (the day before)' : '')

  $effect(() => {
    writeJSON(INPUT_KEY, { type, aircraft, departure } satisfies Saved)
  })

  // A new answer goes on its card on Apps. The same answer again (for example when the tool
  // opens) does not, so the card keeps its place.
  $effect(() => {
    if (onBoard === null || depMin === null) return
    const value = formatClock(onBoard)
    const note = [
      `Departs ${formatClock(depMin)}`,
      `${minutes} min boarding`,
      pay === null ? '' : `${formatMoney(pay)} boarding pay`,
    ]
      .filter(Boolean)
      .join(' · ')
    // The card counts down to the next on-board time, then to the departure.
    const last = readAnswers().boarding
    const end = last?.countdown ? Date.parse(last.countdown.end) : NaN
    if (last && last.value === value && last.note === note && end > Date.now()) return
    const board = nextTimeOfDay(new Date(), onBoard)
    const departs = new Date(board.getTime() + minutes * 60_000)
    saveAnswer({
      appId: 'boarding',
      label: 'Boarding at',
      value,
      note,
      state: 'info',
      at: new Date().toISOString(),
      countdown: { to: board.toISOString(), end: departs.toISOString() },
    })
  })
</script>

{#snippet check(on: boolean)}
  <svg class="check" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    {#if on}<path
        d="M5 12.5l4.5 4.5L19 7.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />{/if}
  </svg>
{/snippet}

<div class="boarding">
  <!-- The one value to type: first, large, and drawn as a field. -->
  <div class="departure">
    <label class="group-title" for="b-departure">Scheduled departure</label>
    <TimeField
      id="b-departure"
      pad
      bind:value={departure}
      placeholder="14:00"
      describedby="b-departure-help"
      enterkeyhint="done"
    />
    <p class="field-help" id="b-departure-help">24-hour time, at the departure station.</p>
  </div>

  <h2 class="group-title" id="b-type">Flight</h2>
  <div class="group" role="radiogroup" aria-labelledby="b-type">
    {#each TYPES as t (t.id)}
      <button
        type="button"
        role="radio"
        aria-checked={type === t.id}
        class="choice"
        onclick={() => (type = t.id)}
      >
        <span class="choice-text">
          <span class="choice-label">{t.label}</span>
          <span class="choice-desc">{t.desc}</span>
        </span>
        {@render check(type === t.id)}
      </button>
    {/each}
  </div>

  {#if type === 'domestic'}
    <h2 class="group-title" id="b-aircraft">Aircraft</h2>
    <div class="group" role="radiogroup" aria-labelledby="b-aircraft">
      {#each AIRCRAFT as a (a.id)}
        <button
          type="button"
          role="radio"
          aria-checked={aircraft === a.id}
          class="choice"
          onclick={() => (aircraft = a.id)}
        >
          <span class="choice-text">
            <span class="choice-label">{a.label}</span>
            <span class="choice-desc">{a.desc}</span>
          </span>
          {@render check(aircraft === a.id)}
        </button>
      {/each}
    </div>
  {/if}

  <div class="group boarding-time">
    <div class="row">
      <span>Boarding time</span>
      <span class="row-value">{minutes} min</span>
    </div>
  </div>

  <section class="result" aria-label="Boarding" aria-live="polite">
    {#if onBoard !== null && report !== null}
      <div class="answer">
        <span class="answer-label">Boarding at</span>
        <span class="answer-value">{formatClock(onBoard)}</span>
        <span class="answer-note">
          {onBoard < 0 ? 'The day before · ' : ''}{minutes} minutes before the {formatClock(
            depMin ?? 0,
          )} departure
        </span>
      </div>
      <div class="line">
        <span class="line-label">Report</span>
        <span class="line-value">{formatClock(report)}{dayNote(report)}</span>
      </div>
      <p class="line-note">
        <RefText
          text="If this is the first flight of your duty period: {reportMinutes(type) === 75
            ? '1:15'
            : '1:00'} before departure ({type === 'domestic' ? 'CBA 11.N.2' : 'CBA 14.E'})."
        />
      </p>
    {:else}
      <p class="wait">Enter the scheduled departure to see boarding time.</p>
    {/if}

    <div class="line pay-line">
      <span class="line-label">Boarding pay</span>
      <span class="line-value money">{pay === null ? '—' : formatMoney(pay)}</span>
    </div>
    {#if pay !== null && rate !== null}
      <p class="line-note">
        <RefText
          text="{minutes} minutes at half your {formatMoney(
            rate,
          )} hourly rate, as pay no credit (CBA 3.D)."
        />
      </p>
    {:else}
      <p class="line-note">
        Add your graduation date to see your boarding pay.
        <a class="link" href="#/settings/pay-rate">Add in Settings</a>
      </p>
    {/if}
  </section>

  <p class="foot">
    <RefText
      text="You get boarding pay for each flight you actually board: also when all passengers deplane, or the flight cancels after boarding. On standby, only when you work the flight (CBA 3.D.1)."
    />
  </p>
  <p class="foot">
    Boarding times taken from <a
      class="link"
      href={SOURCE}
      target="_blank"
      rel="noopener noreferrer"
    >
      apfa.org
    </a>.
  </p>
</div>

<style>
  .boarding {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
  }

  .group-title {
    margin: var(--space-5) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .group-title:first-child {
    margin-top: 0;
  }

  .departure {
    display: grid;
  }

  .departure .group-title {
    display: block;
  }

  /* A field, not a card: a tinted edge, and a caret-coloured ring when it has focus. */
  .departure :global(.time) {
    border: 1.5px solid color-mix(in srgb, var(--tint) 45%, var(--separator));
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.08);
  }

  .field-help {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .boarding-time {
    margin-top: var(--space-5);
  }

  .group {
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .choice + .choice {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 56px;
    padding: 10px var(--space-4);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .choice:active {
    background: var(--field);
  }

  .choice:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .choice-text {
    flex: 1;
    display: grid;
    gap: 2px;
  }

  .choice-label {
    font-size: var(--fs-body);
    font-weight: 600;
  }

  .choice-desc {
    font-size: var(--fs-subhead);
    line-height: 1.35;
    color: var(--ink-2);
  }

  .check {
    flex: none;
    color: var(--tint);
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 52px;
    padding: 4px var(--space-4);
    color: var(--ink);
    font-size: var(--fs-body);
  }

  .row-value {
    font-size: var(--fs-title);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--ink-2);
  }

  .foot {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  /* The answer: Boarding at, big; then report time and boarding pay. */
  .result {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-5);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, var(--tint) 12%, var(--card));
  }

  .answer {
    display: grid;
    gap: 2px;
    padding-bottom: var(--space-3);
    border-bottom: 0.5px solid var(--separator);
  }

  .answer-label,
  .line-label {
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink-2);
  }

  .answer-value {
    font-size: var(--fs-hero);
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
    color: var(--tint);
  }

  .answer-note {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }

  .line-value {
    font-size: var(--fs-title);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }

  .pay-line {
    padding-top: var(--space-3);
    border-top: 0.5px solid var(--separator);
  }

  .money {
    color: #23a455;
  }

  .line-note {
    margin: 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .wait {
    margin: 0;
    color: var(--ink-2);
  }

  .link {
    font-weight: 600;
    color: var(--tint);
  }
</style>
