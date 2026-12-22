<script lang="ts">
  import { nextTimeOfDay } from '../../lib/countdown'
  import { readAnswers, readJSON, saveAnswer, writeJSON } from '../../lib/storage'
  import { formatClock, parseClock } from '../../lib/time'
  import RefText from '../../shell/RefText.svelte'
  import TimeField from '../../shell/TimeField.svelte'
  import { onMount } from 'svelte'
  import committed from '../../../content/rap/rap-times.csv?raw'
  import { readHomeBase } from '../../lib/home-base'
  import { cachedContent, fetchContent } from '../../lib/remote'
  import { callOut, checkIn, checkTrip, CO_TERMINAL_BASES, rapWindow } from './calc'
  import { monthFor, parseRapTimes, RAP_LETTERS, rapLabel, type RapMonths } from './times'

  const INPUT_KEY = 'rap-input'

  interface Saved {
    base: string
    start: string
    restOn: boolean
    release: string
    lastDay: boolean
    flexAfter: boolean
    joining: boolean
    report: string
    ipd: boolean
    nextFull: boolean
    called: string
    coTerminal: boolean
  }

  const saved = readJSON<Partial<Saved>>(INPUT_KEY, {})
  let base = $state('')
  let start = $state(saved.start ?? '')
  let restOn = $state(saved.restOn ?? false)
  let release = $state(saved.release ?? '')
  let lastDay = $state(saved.lastDay ?? false)
  let flexAfter = $state(saved.flexAfter ?? false)
  let joining = $state(saved.joining ?? false)
  let report = $state(saved.report ?? '')
  let ipd = $state(saved.ipd ?? false)
  let nextFull = $state(saved.nextFull ?? false)
  let called = $state(saved.called ?? '')
  /** Only used when no base is chosen: else the base says it. */
  let coTerminalSwitch = $state(saved.coTerminal ?? false)

  // The usual RAP times of each base. They can change each month: the app also gets the file
  // from GitHub, so a new table needs no app update.
  const PATH = 'content/rap/rap-times.csv'
  function read(text: string): RapMonths {
    try {
      return parseRapTimes(text)
    } catch {
      return parseRapTimes(committed)
    }
  }
  let times = $state(read(cachedContent(PATH, committed)))
  onMount(() => {
    void fetchContent(PATH, committed, (t) => Object.keys(parseRapTimes(t)).length > 0).then(
      (text) => {
        if (text) {
          times = read(text)
          if (!tapped || !(month in times)) month = monthFor(times, new Date())
        }
      },
    )
  })
  // The current month when the file has it; another month is one tap away (not kept).
  // svelte-ignore state_referenced_locally
  let month = $state(monthFor(times, new Date()))
  /** A month the FA tapped stays; else the current month is chosen again on each return. */
  let tapped = false
  onMount(() => {
    const again = () => {
      if (document.visibilityState === 'visible' && !tapped) month = monthFor(times, new Date())
    }
    document.addEventListener('visibilitychange', again)
    return () => document.removeEventListener('visibilitychange', again)
  })
  const months = $derived(Object.keys(times))
  const table = $derived(times[month] ?? times[monthFor(times, new Date())])
  const bases = $derived(Object.keys(table))
  // The home base from Settings, when the table has it; else the base chosen last time.
  const homeBase = readHomeBase()
  // svelte-ignore state_referenced_locally
  base = homeBase && homeBase in table ? homeBase : (saved.base ?? '')
  const raps = $derived(base && table[base] ? table[base] : {})

  const startMin = $derived(parseClock(start))
  /** The RAP of the table that has this start time: its published end is used. */
  const picked = $derived(RAP_LETTERS.find((l) => raps[l] && raps[l].start === startMin) ?? null)
  const pickedEnd = $derived(picked ? raps[picked]!.end : undefined)

  function pick(letter: (typeof RAP_LETTERS)[number]) {
    const t = raps[letter]
    if (t) start = formatClock(t.start)
  }
  const releaseMin = $derived(restOn ? parseClock(release) : null)
  const reportMin = $derived(parseClock(report))
  /** The RAP on the schedule, with the start moved to 1 minute after the rest (CBA 12.E.5). */
  const scheduled = $derived(
    startMin === null || (restOn && releaseMin === null)
      ? null
      : rapWindow({ start: startMin, end: pickedEnd, release: releaseMin, lastDay, flexAfter }),
  )
  /** The rest ends after the RAP starts, but before it ends: the Reserve can choose. */
  const shortened = $derived(
    !!scheduled?.rest && scheduled.available > scheduled.start && !scheduled.nextRap,
  )
  /** The next full RAP: the first of the table that starts after the rest, on the same day. */
  const fullLetter = $derived.by(() => {
    const restEnd = scheduled?.rest?.end
    if (restEnd === undefined) return null
    return RAP_LETTERS.find((l) => raps[l] && raps[l].start > restEnd) ?? null
  })
  /** On the next full RAP: by request, or because the rest ends after the RAP (CBA 12.E.5). */
  const moving = $derived(!!scheduled && ((shortened && nextFull) || scheduled.nextRap))
  const rap = $derived(
    !moving
      ? scheduled
      : fullLetter
        ? rapWindow({
            start: raps[fullLetter]!.start,
            end: raps[fullLetter]!.end,
            release: releaseMin,
            lastDay,
            flexAfter,
          })
        : null,
  )
  /** On the next full RAP, but the table cannot say which: Crew Scheduling says. */
  const unknownNext = $derived(moving && !fullLetter)
  const trip = $derived(
    rap === null || reportMin === null
      ? null
      : checkTrip(rap, joining ? reportMin - checkIn(ipd) : reportMin, flexAfter),
  )

  // Short call: report within 2 hours of the call, or 3 hours at a co-terminal base (CBA 12.H.1).
  const coTerminal = $derived(base ? CO_TERMINAL_BASES.includes(base) : coTerminalSwitch)
  const calledMin = $derived(parseClock(called))
  const signInBy = $derived(calledMin === null ? null : calledMin + callOut(coTerminal))

  /** A time with its day, when it is not the day the RAP starts. */
  function when(m: number): string {
    const day = m < 0 ? ' (the day before)' : m >= 1440 ? ' (the next day)' : ''
    return formatClock(m) + day
  }

  const WHY = {
    rest: 'It reports during your rest (CBA 12.E.1).',
    early:
      'It reports before your RAP starts. You do not have to be contactable outside your RAP (CBA 12.G.2).',
    late: 'It reports more than 2 hours after your RAP ends (CBA 12.G.2).',
    flex: 'With a Flex Day after this RAP, the sign-in must be by 23:59 on your last day of Reserve (CBA 12.G.2).',
  }

  $effect(() => {
    writeJSON(INPUT_KEY, {
      base,
      start,
      restOn,
      release,
      lastDay,
      flexAfter,
      joining,
      report,
      ipd,
      nextFull,
      called,
      coTerminal: coTerminalSwitch,
    } satisfies Saved)
  })

  // A new answer goes on its card on Apps, with a countdown to the RAP start, then its end.
  $effect(() => {
    if (!rap || rap.nextRap) return
    const value = `${formatClock(rap.available)}–${formatClock(rap.end)}`
    const note = `Latest report ${formatClock(rap.latestReport)}${
      rap.rest ? ` · Rest ends ${formatClock(rap.rest.end)}` : ''
    }`
    const last = readAnswers().rap
    const ends = last?.countdown ? Date.parse(last.countdown.end) : NaN
    if (last && last.value === value && last.note === note && ends > Date.now()) return
    // The RAP whose end is next: one in progress now counts down to its end.
    const end = nextTimeOfDay(new Date(), rap.end)
    const from = new Date(end.getTime() - (rap.end - rap.available) * 60_000)
    saveAnswer({
      appId: 'rap',
      label: 'RAP',
      value,
      note,
      state: 'info',
      at: new Date().toISOString(),
      countdown: {
        to: from.toISOString(),
        end: end.toISOString(),
        labels: ['RAP starts in', 'RAP ends in'],
      },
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

<div class="rap">
  <!-- The one value every answer needs: first, large, and drawn as a field. -->
  <h2 class="group-title" id="r-pick">Your RAP</h2>
  <div class="group">
    {#if months.length > 1}
      <div class="row">
        <span id="r-month">Month</span>
        <div class="months" role="radiogroup" aria-labelledby="r-month">
          {#each months as m (m)}
            <button
              type="button"
              role="radio"
              aria-checked={month === m}
              class="month"
              onclick={() => {
                month = m
                tapped = true
              }}
            >
              {m}
            </button>
          {/each}
        </div>
      </div>
    {/if}
    <label class="row" for="r-base">
      <span>Base</span>
      <select id="r-base" class="select" bind:value={base}>
        <option value="">Choose</option>
        {#each bases as b (b)}<option value={b}>{b}</option>{/each}
      </select>
    </label>
    {#if base && table[base]}
      <div class="row rap-row">
        <div class="letters" role="radiogroup" aria-labelledby="r-pick">
          {#each RAP_LETTERS as l (l)}
            {#if raps[l]}
              <button
                type="button"
                role="radio"
                aria-checked={picked === l}
                aria-label="RAP {l}, {rapLabel(raps[l])}"
                class="letter"
                onclick={() => pick(l)}
              >
                <span class="letter-name">{l}</span>
                <span class="letter-time">{rapLabel(raps[l])}</span>
              </button>
            {/if}
          {/each}
        </div>
      </div>
    {/if}
  </div>
  {#if !homeBase}
    <p class="foot">
      <a class="link" href="#/settings/home-base">Set your home base</a> to have it chosen each time.
    </p>
  {/if}

  <div class="first">
    <label class="group-title" for="r-start">RAP start</label>
    <TimeField
      id="r-start"
      pad
      bind:value={start}
      placeholder="07:00"
      describedby="r-start-help"
      enterkeyhint="done"
    />
    <p class="field-help" id="r-start-help">
      {picked
        ? `${month} RAP ${picked} at ${base}, ends ${rapLabel(raps[picked]!).slice(-4)}. Type a time to change it.`
        : 'Choose your RAP above, or type its start in base time. The RAP is then 12 hours.'}
    </p>
  </div>

  <h2 class="group-title">Before this RAP</h2>
  <div class="group">
    <label class="row switch-row">
      <span>Released from a sequence</span>
      <input type="checkbox" role="switch" class="switch" bind:checked={restOn} />
    </label>
    {#if restOn}
      <label class="row" for="r-release">
        <span>Release time</span>
        <TimeField id="r-release" size="row" pad bind:value={release} placeholder="--:--" />
      </label>
      {#if shortened}
        <label class="row switch-row">
          <span>Ask for the next full RAP</span>
          <input
            type="checkbox"
            role="switch"
            class="switch"
            bind:checked={nextFull}
            aria-describedby="r-full-note"
          />
        </label>
      {/if}
    {/if}
  </div>
  {#if restOn}
    <p class="foot">
      <RefText
        text="Your release at home base. You get at least 12 hours rest (CBA 12.E.1). It is reducible at your option:"
      />
      <a class="link" href="#/hbr">see Rest/DoubleUp</a>.
    </p>
  {/if}
  {#if restOn && shortened && scheduled}
    <p class="foot" id="r-full-note">
      <RefText
        text="Your rest ends after your RAP starts. You choose: start {formatClock(
          scheduled.available,
        )}, 1 minute after your rest, with the same end; or ask to be placed on the next full RAP (CBA 12.E.5)."
      />
      {#if nextFull}
        {#if fullLetter}
          At {base}, that is RAP {fullLetter}, {rapLabel(raps[fullLetter]!)}.
        {:else if base}
          The {month} table for {base} has no RAP that starts after your rest on this day: ask Crew Scheduling.
        {:else}
          Choose your base above to see which RAP that is.
        {/if}
      {/if}
    </p>
  {/if}

  <h2 class="group-title">This RAP</h2>
  <div class="group">
    <label class="row switch-row">
      <span>Last day of Reserve</span>
      <input type="checkbox" role="switch" class="switch" bind:checked={lastDay} />
    </label>
    <label class="row switch-row">
      <span>Flex Day after this RAP</span>
      <input type="checkbox" role="switch" class="switch" bind:checked={flexAfter} />
    </label>
  </div>

  <section class="result" aria-label="Your RAP" aria-live="polite">
    {#if unknownNext && scheduled}
      <div class="answer">
        <span class="answer-label">Your next full RAP</span>
        <span class="answer-note">
          Rest ends {when(scheduled.rest?.end ?? 0)}. {base
            ? `The ${month} table for ${base} has no later RAP on this day.`
            : 'Choose your base to see which RAP it is.'} Crew Scheduling gives you the RAP.
        </span>
      </div>
      <p class="line-note"><RefText text="CBA 12.E.5" /></p>
    {:else if rap === null}
      <p class="wait">Enter your RAP start to see your RAP.</p>
    {:else}
      <div class="answer">
        <span class="answer-label">Your RAP</span>
        <span class="answer-value">{formatClock(rap.available)}–{formatClock(rap.end)}</span>
        <span class="answer-note">
          {#if moving && fullLetter}
            <RefText
              text={scheduled?.nextRap
                ? `RAP ${fullLetter} at ${base}: your rest ends after your RAP, so you go on the next full RAP (CBA 12.E.5).`
                : `RAP ${fullLetter} at ${base}, the next full RAP after your rest, as you asked (CBA 12.E.5).`}
            />
          {:else if rap.available !== rap.start}
            <RefText
              text="Starts 1 minute after your rest. The end does not change (CBA 12.E.5)."
            />
          {:else}
            {picked ? `RAP ${picked} at ${base}` : '12 hours'}{lastDay || flexAfter
              ? ', ends by 23:59 on your last day'
              : ''}.
          {/if}
          {#if rap.end >= 1440}The end is the next day.{/if}
        </span>
      </div>
      {#if rap.rest}
        <div class="line">
          <span class="line-label">Rest ends</span>
          <span class="line-value">{when(rap.rest.end)}</span>
        </div>
        <div class="line">
          <span class="line-label">No calls before</span>
          <span class="line-value">{when(rap.rest.noCallsUntil)}</span>
        </div>
        <p class="line-note">
          <RefText
            text="Crew Scheduling does not call for the first 8:30 of your rest, only for a change to your next trip. You do not have to answer (CBA 12.E.4)."
          />
        </p>
      {/if}
      <div class="line">
        <span class="line-label">Latest report</span>
        <span class="line-value">{when(rap.latestReport)}</span>
      </div>
      <p class="line-note">
        <RefText
          text={flexAfter
            ? 'With a Flex Day after this RAP: a sign-in by 23:59 (CBA 12.G.2).'
            : 'A sequence can report up to 2 hours after your RAP ends (CBA 12.G.2).'}
        />
      </p>
    {/if}
  </section>

  <h2 class="group-title" id="r-trip">Check a trip</h2>
  <div class="group" role="radiogroup" aria-labelledby="r-trip">
    <button
      type="button"
      role="radio"
      aria-checked={!joining}
      class="choice"
      onclick={() => (joining = false)}
    >
      <span class="choice-text">
        <span class="choice-label">I know the report time</span>
        <span class="choice-desc">The same report as the rest of the crew.</span>
      </span>
      {@render check(!joining)}
    </button>
    <button
      type="button"
      role="radio"
      aria-checked={joining}
      class="choice"
      onclick={() => (joining = true)}
    >
      <span class="choice-text">
        <span class="choice-label">Joining a trip in progress</span>
        <span class="choice-desc">The known departure, less the check-in time.</span>
      </span>
      {@render check(joining)}
    </button>
  </div>
  <div class="group trip">
    <label class="row" for="r-report">
      <span>{joining ? 'Known departure' : 'Report time'}</span>
      <TimeField id="r-report" size="row" pad bind:value={report} placeholder="--:--" />
    </label>
    {#if joining}
      <label class="row switch-row">
        <span>IPD flight (1:15 check-in)</span>
        <input type="checkbox" role="switch" class="switch" bind:checked={ipd} />
      </label>
    {/if}
  </div>

  {#if trip && rap && !rap.nextRap}
    <section
      class={['verdict', trip.ok ? 'legal' : 'illegal']}
      aria-label="Trip"
      aria-live="polite"
    >
      <span class="verdict-head">
        {trip.ok ? 'Can be assigned' : 'Cannot be assigned'}
        <span class="verdict-time">Report {when(trip.report)}</span>
      </span>
      <span class="verdict-text">
        <RefText
          text={trip.ok
            ? `It reports in your RAP, or no later than ${formatClock(rap.latestReport)} (CBA 12.G.2).`
            : WHY[trip.why]}
        />
      </span>
      {#if joining}
        <span class="verdict-text">
          <RefText
            text="Check-in {ipd ? '1:15' : '1:00'} before the known departure (CBA 12.G.2)."
          />
        </span>
      {/if}
    </section>
  {/if}

  <h2 class="group-title">Short call</h2>
  <div class="group">
    <label class="row" for="r-called">
      <span>Crew Scheduling called at</span>
      <TimeField id="r-called" size="row" pad bind:value={called} placeholder="--:--" />
    </label>
    {#if !base}
      <label class="row switch-row">
        <span>Co-terminal base</span>
        <input type="checkbox" role="switch" class="switch" bind:checked={coTerminalSwitch} />
      </label>
    {/if}
  </div>
  <p class="foot">
    {base
      ? `${base} is ${coTerminal ? 'a co-terminal base: 3 hours' : 'not a co-terminal base: 2 hours'} from the call.`
      : 'Co-terminal bases (DCA, LAX, LGA, MIA) get 3 hours from the call; other bases get 2 hours.'}
  </p>

  {#if signInBy !== null}
    <section class="result call" aria-label="Sign in by" aria-live="polite">
      <div class="answer">
        <span class="answer-label">Sign in by</span>
        <span class="answer-value">{formatClock(signInBy)}</span>
        <span class="answer-note">
          {coTerminal ? '3 hours' : '2 hours'} after the call at {formatClock(
            calledMin ?? 0,
          )}{signInBy >= 1440 ? ', the next day' : ''}.
        </span>
      </div>
      <p class="line-note">
        <RefText
          text="If you sign in after the crew's sign-in time, you are paid and credited as if you signed in with the crew (CBA 12.H.1)."
        />
      </p>
      {#if base === 'DCA'}
        <p class="line-note">
          <RefText
            text="Former Shuttle Flight Attendants based in DCA when the Shuttle Fence was removed, who live outside the 2-hour report time, keep a 3-hour report time (CBA 12.H.2)."
          />
        </p>
      {/if}
    </section>
  {/if}
</div>

<style>
  .rap {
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

  .first {
    display: grid;
  }

  .first .group-title {
    display: block;
  }

  .rap > .group-title:first-child {
    margin-top: 0;
  }

  /* The base: the phone's own picker, at the right of the row. */
  .select {
    min-height: 44px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-title);
    font-weight: 500;
    text-align: right;
  }

  .select:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  /* The months of the file, as a segmented control at the right of the row. */
  .months {
    display: flex;
    gap: 2px;
    padding: 2px;
    border-radius: 10px;
    background: var(--field);
  }

  .month {
    min-width: 3.4em;
    min-height: 36px;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    cursor: pointer;
  }

  .month[aria-checked='true'] {
    background: var(--card);
    color: var(--tint);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.14),
      0 0 0 0.5px rgb(0 0 0 / 0.04);
  }

  .month:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  /* RAP A to D: one tap fills the start; the times show under each letter. */
  .rap-row {
    padding-block: 8px;
  }

  .letters {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2px;
    width: 100%;
    padding: 2px;
    border-radius: 10px;
    background: var(--field);
  }

  .letter {
    display: grid;
    justify-items: center;
    gap: 1px;
    min-height: 48px;
    padding: 4px 2px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }

  .letter[aria-checked='true'] {
    background: var(--card);
    color: var(--tint);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.14),
      0 0 0 0.5px rgb(0 0 0 / 0.04);
  }

  .letter:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .letter-name {
    font-size: var(--fs-body);
    font-weight: 700;
  }

  .letter-time {
    font-size: var(--fs-caption, 0.75rem);
    font-variant-numeric: tabular-nums;
    color: var(--ink-2);
  }

  /* A field, not a card: a tinted edge. */
  .first :global(.time) {
    border: 1.5px solid color-mix(in srgb, var(--tint) 45%, var(--separator));
    box-shadow: inset 0 1px 3px rgb(0 0 0 / 0.08);
  }

  .field-help {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .group {
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .trip {
    margin-top: var(--space-3);
  }

  .choice + .choice,
  .row + .row {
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

  /* iOS-style switch, as in Breaks Calc. */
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

  .foot {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  /* The answer: the RAP window, big; then the rest and the latest report. */
  .result {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-5);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, var(--tint) 12%, var(--card));
  }

  .call {
    margin-top: var(--space-3);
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
    font-size: var(--fs-answer);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.025em;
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
    text-align: right;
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

  /* The trip: legal or not, in the same colours as Dutyday Calc. */
  .verdict {
    display: grid;
    gap: 4px;
    margin-top: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-group);
  }

  .verdict.legal {
    background: var(--legal-bg);
  }

  .verdict.illegal {
    background: var(--illegal-bg);
  }

  .verdict-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-2);
    font-size: var(--fs-title);
    font-weight: 700;
  }

  .legal .verdict-head {
    color: var(--legal);
  }

  .illegal .verdict-head {
    color: var(--illegal);
  }

  .verdict-time {
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
  }

  .verdict-text {
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink);
  }
</style>
