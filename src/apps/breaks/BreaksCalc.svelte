<script lang="ts">
  import { untrack } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'
  import TimeField from '../../shell/TimeField.svelte'
  import { readAnswers, readJSON, saveAnswer, writeJSON, type LastAnswer } from '../../lib/storage'
  import { formatClock, formatHM, parseClock, parseHM } from '../../lib/time'
  import {
    BREAK_COUNTS,
    calculateBreaks,
    DEFAULT_GAP,
    DEFAULT_MID_SERVICE,
    DEFAULT_SERVICE,
    type BreakCount,
    type BreaksResult,
  } from './calc'

  const INPUT_KEY = 'breaks-input'

  interface Saved {
    breaks: BreakCount
    start: string
    gap: string
    arrival: string
    service: string
    /** Round every time to 5 minutes. Missing in inputs saved by an older version. */
    round5?: boolean
    /** Mid-flight service between two breaks (off by default). */
    midOn?: boolean
    midLength?: string
    /** The break it follows; null means the default for the number of breaks. */
    midAfter?: number | null
  }

  const saved = readJSON<Saved>(INPUT_KEY, {
    breaks: 2,
    start: '',
    gap: String(DEFAULT_GAP),
    arrival: '',
    service: formatHM(DEFAULT_SERVICE),
  })

  let breaks = $state<BreakCount>(saved.breaks)
  let start = $state(saved.start)
  let gap = $state(saved.gap)
  let arrival = $state(saved.arrival)
  // Inputs saved by an older version are "1:20": show them as "1h 20m".
  const savedService = parseHM(saved.service)
  let service = $state(savedService === null ? saved.service : formatHM(savedService))
  let round5 = $state(saved.round5 === true)
  let midOn = $state(saved.midOn === true)
  let midLength = $state(saved.midLength ?? formatHM(DEFAULT_MID_SERVICE))
  let midAfter = $state<number | null>(saved.midAfter ?? null)

  /** Default place of the mid-flight service: after break 1 of 2, after break 2 of 3 or 4. */
  const midAfterUsed = $derived(Math.min(midAfter ?? Math.ceil(breaks / 2), breaks - 1))
  const midChoices = $derived(Array.from({ length: breaks - 1 }, (_, i) => i + 1))

  /** The inputs of the result on screen; null before the first calculation. */
  let shownFor = $state<Saved | null>(null)
  let result = $state<BreaksResult | null>(null)
  let tried = $state(false)

  const current = $derived<Saved>({
    breaks,
    start,
    gap,
    arrival,
    service,
    round5,
    midOn,
    midLength,
    midAfter: midAfterUsed,
  })
  const changed = $derived(
    shownFor !== null && JSON.stringify(shownFor) !== JSON.stringify(current),
  )

  const startMin = $derived(parseClock(start))
  const arrivalMin = $derived(parseClock(arrival))
  const gapMin = $derived(/^\d{1,3}$/.test(gap.trim()) ? Number(gap.trim()) : null)
  const serviceMin = $derived(parseHM(service))
  const midMin = $derived(midOn ? parseHM(midLength) : 0)
  const missing = $derived(
    startMin === null ||
      arrivalMin === null ||
      gapMin === null ||
      serviceMin === null ||
      midMin === null,
  )

  // Keep the inputs, so the tool opens with the last values (5 min / 1:20 only the first time).
  $effect(() => {
    writeJSON(INPUT_KEY, current)
  })

  function calculate() {
    tried = true
    if (
      startMin === null ||
      arrivalMin === null ||
      gapMin === null ||
      serviceMin === null ||
      midMin === null
    )
      return
    const r = calculateBreaks({
      breaks,
      start: startMin,
      gap: gapMin,
      arrival: arrivalMin,
      service: serviceMin,
      round5,
      mid: midOn ? { after: midAfterUsed, length: midMin } : undefined,
    })
    result = r
    shownFor = { ...current }
    if (r.ok) {
      const answer: LastAnswer = {
        appId: 'breaks',
        label: 'Each break',
        value: formatHM(r.breakLength),
        note: `Service ${formatClock(r.serviceStart)} · Arrival time ${formatClock(r.arrival)}`,
        state: 'info',
        at: new Date().toISOString(),
        items: r.breaks.flatMap((b) => {
          const item = {
            label: `Break ${b.n}`,
            value: formatClock(b.start),
            detail: formatClock(b.end),
          }
          return r.mid?.after === b.n
            ? [
                item,
                {
                  label: 'Mid service',
                  value: formatClock(r.mid.start),
                  detail: formatClock(r.mid.end),
                },
              ]
            : [item]
        }),
      }
      saveAnswer(answer)
    }
  }

  // Opened again (for example from its card on Apps): show the last result at once.
  untrack(() => {
    if (readAnswers().breaks !== undefined && startMin !== null && arrivalMin !== null) {
      calculate()
      tried = false
    }
  })

  /** The rest time that is split: every break plus the minutes that go to service. */
  function restTime(r: Extract<BreaksResult, { ok: true }>): number {
    return r.breakLength * r.breaks.length + r.leftover
  }

  function clock(minutes: number): string {
    return formatClock(minutes)
  }
</script>

<div class="calc">
  <p class="tz">
    <Glyph name="globe" size={18} />
    <span><strong>Note:</strong> Use Arrival Timezone</span>
  </p>

  <form
    onsubmit={(e) => {
      e.preventDefault()
      calculate()
    }}
    novalidate
  >
    <div class="segmented" role="radiogroup" aria-label="Number of breaks">
      {#each BREAK_COUNTS as n (n)}
        <button type="button" role="radio" aria-checked={breaks === n} onclick={() => (breaks = n)}>
          {n} breaks
        </button>
      {/each}
    </div>

    <div class="group inputs">
      <label class="row" for="b-start">
        <span>Break start time</span>
        <TimeField
          id="b-start"
          size="row"
          pad
          bind:value={start}
          placeholder="--:--"
          invalid={tried && startMin === null}
        />
      </label>
      <label class="row" for="b-gap">
        <span>Time between breaks</span>
        <span class={['minutes', { invalid: tried && gapMin === null }]}>
          <input
            id="b-gap"
            class="min-input"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            maxlength="3"
            bind:value={gap}
            oninput={(e) => {
              const el = e.currentTarget
              gap = el.value.replace(/\D/g, '').slice(0, 3)
              el.value = gap
            }}
            aria-invalid={tried && gapMin === null}
          />
          <span class="unit">min</span>
        </span>
      </label>
      <label class="row" for="b-arrival">
        <span>Arrival time</span>
        <TimeField
          id="b-arrival"
          size="row"
          pad
          bind:value={arrival}
          placeholder="--:--"
          invalid={tried && arrivalMin === null}
        />
      </label>
      <label class="row" for="b-service">
        <span>Follow-on service</span>
        <TimeField
          id="b-service"
          size="row"
          bind:value={service}
          unit="hm"
          placeholder="1h 20m"
          enterkeyhint="done"
          invalid={tried && serviceMin === null}
        />
      </label>
    </div>
    <p class="note">
      Enter times as 24-hour digits, for example 0130. Follow-on service is hours and minutes.
    </p>

    <div class="group inputs">
      <label class="row switch-row">
        <span>Mid-flight service</span>
        <input type="checkbox" role="switch" class="switch" bind:checked={midOn} />
      </label>
      {#if midOn}
        <label class="row" for="b-mid">
          <span>Mid service length</span>
          <TimeField
            id="b-mid"
            size="row"
            bind:value={midLength}
            unit="hm"
            placeholder="45m"
            enterkeyhint="done"
            invalid={tried && midMin === null}
          />
        </label>
        <div class="row">
          <span id="mid-after">After break</span>
          {#if midChoices.length > 1}
            <div class="mini-seg" role="radiogroup" aria-labelledby="mid-after">
              {#each midChoices as k (k)}
                <button
                  type="button"
                  role="radio"
                  aria-checked={midAfterUsed === k}
                  aria-label="After break {k}"
                  onclick={() => (midAfter = k)}
                >
                  {k}
                </button>
              {/each}
            </div>
          {:else}
            <span class="fixed">1</span>
          {/if}
        </div>
      {/if}
    </div>

    <div class="group">
      <label class="row switch-row">
        <span>Round to 5 minutes</span>
        <input
          type="checkbox"
          role="switch"
          class="switch"
          bind:checked={round5}
          aria-describedby="round-help"
        />
      </label>
    </div>
    <p class="note" id="round-help">
      Every break time ends in 0 or 5. The extra minutes go to follow-on service.
    </p>

    {#if tried && missing}
      <p class="error" role="alert">Enter every time to calculate.</p>
    {/if}

    {#if shownFor === null}
      <button class="primary" type="submit">Calculate</button>
    {:else}
      <button class="primary" type="submit" disabled={!changed}>Recalculate</button>
    {/if}
  </form>

  {#if result && !result.ok}
    <div class="problem" role="alert">
      {#if result.error === 'no-time'}
        <p class="problem-title">No time for {breaks} breaks</p>
        <p>
          The time from the first break to arrival is not longer than follow-on service{midOn
            ? ', mid-flight service'
            : ''} and the time between breaks. Check the times, or choose fewer breaks.
        </p>
      {:else}
        <p class="problem-title">Check the times</p>
        <p>One of the values is not a valid time.</p>
      {/if}
    </div>
  {:else if result && result.ok}
    <section class={['result', { stale: changed }]} aria-label="Breaks" aria-live="polite">
      <!-- Banner: the length every break gets. -->
      <div class="banner">
        <span class="banner-label">Each break</span>
        <span class="banner-value">{formatHM(result.breakLength)}</span>
      </div>

      {#if changed}
        <p class="stale-note">You changed a value. Tap Recalculate to update the breaks.</p>
      {/if}

      <ol class="cards" aria-label="Break times">
        {#each result.breaks as b (b.n)}
          <li class="break-card">
            <span class="break-name">Break {b.n}</span>
            <span class="break-time">
              <span class="t">
                {clock(b.start)}
              </span>
              <span class="dash" aria-label="to">–</span>
              <span class="t">
                {clock(b.end)}
              </span>
            </span>
          </li>
          {#if result.mid && result.mid.after === b.n}
            <li class="break-card mid-card">
              <span class="break-name">Mid-flight service</span>
              <span class="break-time">
                <span class="t">{clock(result.mid.start)}</span>
                <span class="dash" aria-label="to">–</span>
                <span class="t">{clock(result.mid.end)}</span>
              </span>
            </li>
          {/if}
        {/each}
      </ol>

      <ul class="group times">
        <li class="row">
          <span class="what">Follow-on service</span>
          <span class="when">
            {clock(result.serviceStart)}
          </span>
        </li>
        <li class="row">
          <span class="what">Arrival</span>
          <span class="when">
            {clock(result.arrival)}
          </span>
        </li>
      </ul>
      <p class="note">
        <span class="nowrap">{formatHM(result.available)}</span> to arrival −
        <span class="nowrap">{formatHM(result.serviceLength - result.leftover)}</span> service −
        {#if result.mid}
          <span class="nowrap">{formatHM(result.mid.end - result.mid.start)}</span> mid service −
        {/if}
        {result.breaks.length} × {result.gap} min between =
        <span class="nowrap">{formatHM(restTime(result))}</span>, split {result.breaks.length} ways.
        {#if result.rounded && result.startShift > 0}
          Rounded to 5 minutes: break 1 starts at {clock(result.breaks[0].start)},
          {result.startShift} min after {start}.
        {/if}
        {#if result.leftover > 0}
          The extra {result.leftover} min goes to follow-on service, so it starts {result.leftover}
          min early.
        {/if}
      </p>
    </section>
  {/if}
</div>

<style>
  .calc {
    display: grid;
    gap: var(--space-4);
    padding-bottom: var(--space-6);
  }

  form {
    display: grid;
    gap: var(--space-4);
  }

  /* The time zone note is the one thing to get right first, so it leads. */
  .tz {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--field);
    color: var(--ink);
    font-size: var(--fs-subhead);
  }

  .tz :global(svg) {
    flex: none;
    color: var(--tint);
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
    padding: 2px;
    border-radius: 9px;
    background: var(--field);
  }

  .segmented button {
    min-height: 36px;
    padding: 4px 6px;
    border: 0;
    border-radius: 7px;
    background: none;
    color: var(--ink);
    font-size: var(--fs-subhead);
    font-weight: 500;
    transition:
      background-color var(--dur-state) var(--ease-out),
      box-shadow var(--dur-state) var(--ease-out);
  }

  .segmented button[aria-checked='true'] {
    background: var(--segment-on);
    font-weight: 600;
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.12),
      0 1px 2px rgb(0 0 0 / 0.12),
      0 3px 8px rgb(0 0 0 / 0.08);
  }

  .group {
    margin: 0;
    padding: 0;
    list-style: none;
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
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

  /* iOS-style switch, as in Dutyday Calc. */
  .switch-row {
    cursor: pointer;
  }

  .switch {
    appearance: none;
    flex: none;
    position: relative;
    width: 51px;
    height: 31px;
    margin: 0;
    border-radius: 999px;
    background: var(--field);
    cursor: pointer;
    transition: background-color var(--dur-state) var(--ease-out);
  }

  .switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 27px;
    height: 27px;
    border-radius: 50%;
    background: #fff;
    box-shadow:
      0 3px 8px rgb(0 0 0 / 0.15),
      0 1px 1px rgb(0 0 0 / 0.16);
    transition: transform var(--dur-state) var(--ease-out);
  }

  .switch:checked {
    background: var(--legal);
  }

  .switch:checked::after {
    transform: translateX(20px);
  }

  .switch:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .switch,
    .switch::after {
      transition: none;
    }
  }

  /* The mid-flight service card: the same shape as a break, filled like a field, so the eye
     reads it as "not a break". */
  .break-card.mid-card {
    background: var(--field);
    box-shadow: none;
  }

  .break-card.mid-card .break-time {
    font-size: var(--fs-title);
  }

  .mini-seg {
    display: flex;
    gap: 2px;
    padding: 2px;
    border-radius: 9px;
    background: var(--field);
  }

  .mini-seg button {
    min-width: 44px;
    min-height: 36px;
    border: 0;
    border-radius: 7px;
    background: none;
    color: var(--ink);
    font-size: var(--fs-body);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .mini-seg button[aria-checked='true'] {
    background: var(--segment-on);
    color: var(--tint);
    font-weight: 600;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
  }

  .mini-seg button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 1px;
  }

  .fixed {
    padding-right: 10px;
    color: var(--ink-2);
    font-size: var(--fs-title);
    font-weight: 500;
  }

  .row + .row {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  /* Input rows: the value boxes have their own padding, so the row needs less at the right. */
  .inputs .row {
    padding-right: var(--space-2);
  }

  /* The minutes box matches TimeField's row box: focus shows inside it, not clipped. */
  .minutes {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 44px;
    padding: 0 10px;
    border-radius: 10px;
  }

  .minutes:focus-within {
    background: color-mix(in srgb, var(--tint) 14%, transparent);
    box-shadow: inset 0 0 0 2px var(--focus);
  }

  .minutes.invalid {
    box-shadow: inset 0 0 0 2px var(--illegal);
  }

  .min-input {
    width: 3ch;
    min-height: 40px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--tint);
    font-family: var(--font);
    font-size: var(--fs-title);
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    text-align: right;
    caret-color: var(--tint);
  }

  .min-input:focus {
    outline: none;
  }

  .unit {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .note {
    margin: calc(var(--space-2) * -1) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  /* A duration such as "6h 25m" stays on one line. */
  .nowrap {
    white-space: nowrap;
  }

  .error {
    margin: calc(var(--space-2) * -1) var(--space-4) 0;
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--illegal);
  }

  .primary {
    width: 100%;
    min-height: 54px;
    border: 0;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-size: var(--fs-body);
    font-weight: 600;
    transition:
      transform var(--dur-press) var(--ease-out),
      opacity var(--dur-state) var(--ease-out);
  }

  .primary:active:not(:disabled) {
    transform: scale(0.97);
  }

  .primary:disabled {
    background: var(--field);
    box-shadow: none;
    color: var(--ink-2);
  }

  .result {
    display: grid;
    gap: var(--space-4);
    transition: opacity var(--dur-state) var(--ease-out);
  }

  /* Old numbers stay readable but clearly out of date until Recalculate. */
  .result.stale .banner,
  .result.stale .cards,
  .result.stale .times {
    opacity: 0.45;
  }

  .stale-note {
    margin: calc(var(--space-2) * -1) var(--space-4) 0;
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--tint);
  }

  .banner {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, var(--tint) 12%, var(--card));
    color: var(--ink);
  }

  .banner-label {
    font-size: var(--fs-body);
    font-weight: 600;
  }

  .banner-value {
    font-size: var(--fs-title);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--tint);
  }

  .cards {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .break-card {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
  }

  .break-name {
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink-2);
  }

  .break-time {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0 var(--space-2);
    font-size: var(--fs-answer);
    font-weight: 300;
    line-height: 1.1;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }

  .break-time .t {
    display: inline-flex;
    align-items: baseline;
  }

  .break-time .dash {
    color: var(--ink-2);
  }

  .what {
    font-weight: 600;
  }

  .when {
    display: flex;
    align-items: baseline;
    gap: 2px;
    font-size: var(--fs-title);
    font-variant-numeric: tabular-nums;
  }

  .dash {
    padding: 0 2px;
    color: var(--ink-2);
  }

  .problem {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--illegal-bg);
    color: var(--ink);
    font-size: var(--fs-subhead);
    line-height: 1.4;
  }

  .problem-title {
    font-size: var(--fs-body);
    font-weight: 700;
  }
</style>
