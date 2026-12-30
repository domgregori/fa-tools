<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { readSchedule, writeSchedule } from './saved'
  import {
    linkMonths,
    parseSchedule,
    portalUrl,
    ScheduleError,
    type Contact,
    type DutyPeriod,
    type Flight,
    type OtherEvent,
    type Schedule,
    type ScheduleProblem,
    type Sequence,
  } from './schedule'

  // The schedule: the last one on this phone (without hotels and phones), until a new paste.
  let schedule = $state<Schedule | null>(readSchedule())
  /** True after a paste on this screen: only then the hotel and transport are there. */
  let fresh = $state(false)
  let text = $state('')
  let problem = $state<ScheduleProblem | null>(null)
  let area = $state<HTMLTextAreaElement>()
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  const FULL = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ]
  const links = linkMonths(new Date())

  function read(value: string) {
    if (value.trim() === '') return void (problem = null)
    try {
      const s = parseSchedule(value)
      schedule = s
      fresh = true
      writeSchedule(s)
      text = ''
      problem = null
      window.scrollTo(0, 0)
    } catch (e) {
      problem = e instanceof ScheduleError ? e.problem : 'notSchedule'
    }
  }

  async function paste() {
    try {
      text = await navigator.clipboard.readText()
      read(text)
    } catch {
      area?.focus()
    }
  }

  function clear() {
    schedule = null
    fresh = false
    writeSchedule(null)
  }

  const today = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()

  /** "2026-12-05T19:45:00" → "19:45". */
  const hm = (iso: string) => iso.slice(11, 16)
  /** "2026-12-05T19:45:00" → "5 Dec". */
  const dayMonth = (iso: string) =>
    `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`
  /** "5 Dec 19:45". */
  const when = (iso: string) => (iso ? `${dayMonth(iso)} ${hm(iso)}` : '')
  const days = (a: string, b: string) =>
    a.slice(0, 10) === b.slice(0, 10) ? dayMonth(a) : `${dayMonth(a)} – ${dayMonth(b)}`
  /** A phone number for a tel: link: only digits and a leading +. */
  const tel = (phone: string) => phone.trim().replace(/(?!^\+)[^\d]/g, '')
  /** A safe id for a card, from an event code. */
  const cardId = (code: string) => `ev-${code.replace(/[^A-Za-z0-9_-]/g, '_')}`

  function show(code: string) {
    const el = document.getElementById(cardId(code))
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    el?.focus({ preventScroll: true })
  }

  /** Where a day's bar starts and ends in the week, so a trip reads as one bar. */
  function segment(week: Schedule['weeks'][number], i: number, c: string) {
    return {
      start: i === 0 || !week[i - 1].events.includes(c),
      end: i === week.length - 1 || !week[i + 1].events.includes(c),
    }
  }
</script>

<div class="schedule">
  <section class="get" aria-labelledby="get-title">
    <h2 class="group-title" id="get-title">Get your schedule</h2>
    <div class="group">
      {#each links as l, i (i)}
        <a
          class="row link"
          href={portalUrl(l.month, l.year)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span class="what">Open my schedule as JSON · {FULL[l.month - 1]} {l.year}</span>
          <Glyph name="openExternal" size={18} />
        </a>
      {/each}
    </div>
    <ol class="steps">
      <li>Open the link. Log in to the FA portal if it asks, then open the link again.</li>
      <li>Select all of the text on the page and copy it.</li>
      <li>Come back here and paste it.</li>
    </ol>

    <label class="what-label" for="schedule-text">Schedule JSON</label>
    <textarea
      id="schedule-text"
      bind:this={area}
      bind:value={text}
      oninput={() => read(text)}
      rows="4"
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      placeholder="Paste here …"
      aria-describedby="schedule-help"
      aria-invalid={problem ? 'true' : undefined}></textarea>
    {#if problem}
      <p class="error" role="alert">
        {problem === 'notJson'
          ? 'This is not all of the page. On the portal page, select all of the text, copy it and paste it again.'
          : 'This is not your schedule. Open the link above, then copy all of the page.'}
      </p>
    {/if}
    <div class="actions">
      {#if canPaste}
        <button type="button" class="action primary" onclick={paste}>
          <Glyph name="copy" size={17} /> Paste
        </button>
      {/if}
      {#if schedule}
        <button type="button" class="action" onclick={clear}>Clear</button>
      {/if}
    </div>
    <p class="help" id="schedule-help">
      FA Tools reads it on this phone and sends it nowhere. It keeps the last schedule here, without
      your employee number, hotels or phone numbers.
    </p>
  </section>

  {#if schedule}
    <header class="month">
      <h2>{schedule.month.display || schedule.month.name}</h2>
      <p>
        {days(schedule.month.start, schedule.month.end)}{#if schedule.base}&nbsp;· {schedule.base}{/if}{#if schedule.asOf}&nbsp;·
          as of {when(schedule.asOf)}{/if}
      </p>
    </header>
    {#if schedule.projectedPay}
      <dl class="keys">
        <div>
          <dt>Projected pay</dt>
          <dd>{schedule.projectedPay}</dd>
        </div>
        <div>
          <dt>Trips</dt>
          <dd>{schedule.events.filter((e) => e.kind === 'sequence').length}</dd>
        </div>
      </dl>
    {/if}

    <h2 class="group-title" id="cal-title">Month</h2>
    <div class="calendar" role="grid" aria-labelledby="cal-title">
      <div class="cal-row head" role="row">
        {#each ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as d (d)}
          <span role="columnheader">{d}</span>
        {/each}
      </div>
      {#each schedule.weeks as week, w (w)}
        <div class="cal-row" role="row">
          {#each week as day, i (day.date)}
            <div
              class={['cell', { out: !day.inMonth, today: day.date === today }]}
              role="gridcell"
              aria-label="{day.day} {MONTHS[Number(day.date.slice(5, 7)) - 1]}{day.events.length
                ? `: ${day.events.join(', ')}`
                : ''}{day.date === today ? ', today' : ''}"
            >
              <span class="num">{day.day}</span>
              {#each day.events as c (c)}{@render bar(c, segment(week, i, c))}{/each}
            </div>
          {/each}
        </div>
      {/each}
    </div>

    <h2 class="group-title" id="trips-title">Trips</h2>
    {#if schedule.events.length === 0}
      <p class="empty">Nothing is on this schedule.</p>
    {:else}
      <ul class="cards" aria-labelledby="trips-title">
        {#each schedule.events as e, i (i)}
          <li>
            {#if e.kind === 'sequence'}
              {@render sequence(e)}
            {:else}
              {@render other(e)}
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if !fresh && schedule.events.some((e) => e.kind === 'sequence')}
      <p class="note">Hotels and transport show only right after you paste.</p>
    {/if}
    <p class="note">
      Check your schedule in the FA portal. This is a copy from {when(schedule.asOf) ||
        'your paste'}.
    </p>
  {/if}
</div>

{#snippet bar(c: string, seg: { start: boolean; end: boolean })}
  <button
    type="button"
    class={['bar', { start: seg.start, end: seg.end }]}
    tabindex={seg.start ? 0 : -1}
    aria-label="Show {c}"
    onclick={() => show(c)}
  >
    {#if seg.start}<span>{c}</span>{/if}
  </button>
{/snippet}

{#snippet contact(label: string, c: Contact | undefined)}
  {#if c}
    <p class="contact">
      <span class="contact-label">{label}</span>
      <span class="contact-name">{c.name}</span>
      {#if tel(c.phone)}<a class="call" href="tel:{tel(c.phone)}">
          <Glyph name="phone" size={15} />
          {c.phone}
        </a>{/if}
    </p>
  {/if}
{/snippet}

{#snippet flight(f: Flight)}
  <li class={['flight', { gone: f.cancelled || f.removed }]}>
    <span class="fnum">{f.number}</span>
    <span class="route">{f.from} → {f.to}</span>
    <span class="times">
      {hm(f.departs)}–{hm(f.arrives)}{#if f.departActual || f.arriveActual}<span class="actual">
          actual {f.departActual || '–'}–{f.arriveActual || '–'}
        </span>{/if}
    </span>
    {#if f.deadhead}<span class="tag">Deadhead</span>{/if}
    {#if f.cancelled}<span class="tag bad">Cancelled</span>{/if}
    {#if f.removed}<span class="tag bad">Removed</span>{/if}
  </li>
{/snippet}

{#snippet duty(d: DutyPeriod)}
  <div class="duty">
    <p class="duty-head">
      <b>Duty {d.number}</b>
      <span>{when(d.begin)} – {hm(d.end)}</span>
      <span>Duty {d.dutyTime}</span>
      <span>Pay {d.pay}</span>
    </p>
    <ul class="flights">
      {#each d.flights as f, i (i)}{@render flight(f)}{/each}
    </ul>
    {#each d.flights as f, i (i)}
      {@render contact('Hotel', f.hotel)}
      {@render contact('Transport', f.transportIn)}
      {#if f.transportOut && (f.transportOut.name !== f.transportIn?.name || f.transportOut.phone !== f.transportIn?.phone)}
        {@render contact('Transport back', f.transportOut)}
      {/if}
    {/each}
    {#if d.layover}
      <p class="layover"><Glyph name="bed" size={15} /> Layover {d.layoverCity} · {d.layover}</p>
    {/if}
  </div>
{/snippet}

{#snippet sequence(s: Sequence)}
  <article class="card" id={cardId(s.code)} tabindex="-1" aria-label="Sequence {s.code}">
    <header>
      <span class="day">{days(s.report, s.release)}</span>
      <h3>Sequence {s.code}</h3>
      <span class="value"><span class="value-label">Credit</span> {s.credit}</span>
    </header>
    <p class="meta">
      <span>Report {when(s.report)}</span>
      <span>Release {when(s.release)}</span>
      {#if s.position}<span>Position {s.position}</span>{/if}
      {#if s.tafb}<span>TAFB {s.tafb}</span>{/if}
      <span>Block {s.block}</span>
      {#if s.ipd}<span class="badge">IPD</span>{:else if s.international}<span class="badge">
          International
        </span>{/if}
    </p>
    {#each s.duties as d (d.number)}{@render duty(d)}{/each}
  </article>
{/snippet}

{#snippet other(e: OtherEvent)}
  <article class="card other" id={cardId(e.code)} tabindex="-1" aria-label={e.title}>
    <header>
      {#if e.start}<span class="day">{days(e.start, e.end || e.start)}</span>{/if}
      <h3>{e.title}</h3>
      {#if e.credit && e.credit !== '00:00'}<span class="value">
          <span class="value-label">Credit</span>
          {e.credit}
        </span>{/if}
    </header>
    <p class="meta">
      <span>{e.type}</span>
      {#if e.start}<span>{when(e.start)}{e.end ? ` – ${when(e.end)}` : ''}</span>{/if}
    </p>
  </article>
{/snippet}

<style>
  .schedule {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
  }

  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .get .group-title {
    margin-top: 0;
  }

  .group {
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 48px;
    padding: 0 var(--space-4);
    color: var(--tint);
    text-decoration: none;
    font-size: var(--fs-body);
  }

  .row + .row {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .row .what {
    flex: 1;
    min-width: 0;
  }

  .row:focus-visible,
  .action:focus-visible,
  .bar:focus-visible,
  .call:focus-visible,
  textarea:focus-visible,
  .card:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .steps {
    margin: var(--space-2) var(--space-4) var(--space-4);
    padding-left: 1.2em;
    font-size: var(--fs-footnote);
    line-height: 1.45;
    color: var(--ink-2);
  }

  .what-label {
    display: block;
    margin: 0 var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  textarea {
    width: 100%;
    padding: var(--space-3);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--ink);
    font:
      0.8rem/1.4 ui-monospace,
      SFMono-Regular,
      Menlo,
      Consolas,
      monospace;
    resize: vertical;
  }

  textarea[aria-invalid='true'] {
    box-shadow: inset 0 0 0 2px var(--illegal);
  }

  .error {
    margin: var(--space-2) var(--space-4) 0;
    color: var(--illegal);
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: var(--space-3) var(--space-4) 0;
  }

  .action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .action.primary {
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    color: #fff;
  }

  .help,
  .note {
    margin: var(--space-3) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .month {
    margin: var(--space-6) var(--space-4) 0;
  }

  .month h2 {
    margin: 0;
    font-size: var(--fs-title);
    font-weight: 700;
    text-transform: capitalize;
  }

  .month p {
    margin: 2px 0 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .keys {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin: var(--space-3) 0 0;
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .keys div {
    display: grid;
    gap: 2px;
    padding: var(--space-3) var(--space-4);
  }

  .keys div + div {
    box-shadow: -0.5px 0 0 var(--separator);
  }

  .keys dt {
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .keys dd {
    margin: 0;
    font-size: var(--fs-title);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  /* The month: 7 columns; a trip is a bar across its days, square where it goes on. */
  .calendar {
    display: grid;
    gap: 2px;
    padding: var(--space-2) 0;
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .cal-row {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
  }

  .cal-row.head span {
    text-align: center;
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .cell {
    display: grid;
    align-content: start;
    gap: 2px;
    min-height: 52px;
    padding: 2px 0;
  }

  .cell .num {
    justify-self: center;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 999px;
    font-size: var(--fs-footnote);
    font-variant-numeric: tabular-nums;
  }

  .cell.out .num {
    color: var(--ink-2);
    opacity: 0.55;
  }

  .cell.today .num {
    background: var(--tint);
    color: #fff;
    font-weight: 700;
  }

  .bar {
    height: 18px;
    margin: 0;
    padding: 0 4px;
    border: 0;
    border-radius: 0;
    background: color-mix(in srgb, #0e9aa7 32%, var(--card));
    color: var(--ink);
    font: inherit;
    font-size: 0.68rem;
    font-weight: 700;
    text-align: left;
    white-space: nowrap;
    overflow: visible;
    cursor: pointer;
  }

  .bar.start {
    margin-left: 3px;
    border-top-left-radius: 6px;
    border-bottom-left-radius: 6px;
  }

  .bar.end {
    margin-right: 3px;
    border-top-right-radius: 6px;
    border-bottom-right-radius: 6px;
  }

  .bar span {
    position: relative;
    z-index: 1;
  }

  .empty {
    margin: 0 var(--space-4);
    color: var(--ink-2);
  }

  .cards {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .card {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    scroll-margin-top: calc(var(--safe-top) + 64px);
  }

  .card header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-3);
  }

  .day {
    grid-column: 1 / -1;
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .card h3 {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 700;
  }

  .value {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .value-label {
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .card p {
    margin: 0;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .badge,
  .tag {
    padding: 0 7px;
    border-radius: 999px;
    background: color-mix(in srgb, #0e9aa7 22%, var(--card));
    color: var(--ink);
    font-size: var(--fs-caption);
    font-weight: 700;
  }

  .tag.bad {
    background: var(--illegal-bg);
    color: var(--illegal);
  }

  .duty {
    display: grid;
    gap: 6px;
    padding-top: var(--space-2);
    border-top: 0.5px solid var(--separator);
  }

  .duty-head {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .duty-head span {
    color: var(--ink-2);
  }

  .flights {
    display: grid;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .flight {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px var(--space-2);
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .flight.gone .route,
  .flight.gone .times {
    text-decoration: line-through;
    color: var(--ink-2);
  }

  .fnum {
    min-width: 3.2em;
    font-weight: 700;
  }

  .actual {
    margin-left: 6px;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .contact,
  .layover {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px var(--space-2);
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .contact-label {
    font-weight: 600;
  }

  .contact-name {
    color: var(--ink);
  }

  .call {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 32px;
    color: var(--tint);
    text-decoration: none;
    font-variant-numeric: tabular-nums;
  }
</style>
