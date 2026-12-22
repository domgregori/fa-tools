<script lang="ts">
  import { readHomeBase } from '../../lib/home-base'
  import { untrack } from 'svelte'
  import { readAnswers, readJSON, saveAnswer, writeJSON, type LastAnswer } from '../../lib/storage'
  import { formatClock, parseClock, parseDuration, formatWhen } from '../../lib/time'
  import Glyph from '../../shell/Glyph.svelte'
  import RefText from '../../shell/RefText.svelte'
  import { calculate } from './calc'
  import { findTripRule, tripRules, type LastLeg, type TripType } from './rules'
  import TimeField from '../../shell/TimeField.svelte'
  import {
    asksLastLeg,
    findKind,
    kindChoices,
    lastLegFor,
    narrowChoice,
    narrowQuestions,
    restoreKind,
    tripName,
    typeFitsKind,
    type FlyingKind,
  } from './flow'

  type Step = 'kind' | 'narrow' | 'station' | 'time' | 'block' | 'lastLeg' | 'result'

  /** Answers are kept on the phone, so the next use starts from the last trip. */
  interface Saved {
    kind: FlyingKind | null
    type: TripType | null
    /** Airport code of the sign-in (or XL departure) station; only to label the answer. */
    station?: string
    signIn: string
    departure: string
    block: string
    lastLeg: LastLeg | null
  }
  const SAVED_KEY = 'dutyday-input'
  const saved = readJSON<Saved>(SAVED_KEY, {
    kind: null,
    type: null,
    signIn: '',
    departure: '',
    block: '',
    lastLeg: null,
  })

  // A type saved by an older version may no longer exist (the domestic 2-leg type was removed),
  // and answers from before the two-step question have no kind: ask again when it is not clear.
  const savedType = tripRules.some((r) => r.type === saved.type) ? saved.type : null
  const savedKind = restoreKind(saved.kind, savedType)
  let kind = $state<FlyingKind | null>(savedKind)
  let type = $state<TripType | null>(savedKind ? savedType : null)
  // The home base from Settings fills an empty station; the FA can type another.
  const homeBase = readHomeBase()
  let station = $state(saved.station || homeBase)
  let signIn = $state(saved.signIn)
  let departure = $state(saved.departure)
  let block = $state(saved.block)
  let lastLeg = $state<LastLeg | null>(saved.lastLeg)
  let fuelLanding = $state(false)
  let showCalc = $state(false)
  let step = $state<Step>('kind')
  let tried = $state(false)

  const rule = $derived(type ? findTripRule(type) : null)
  const isXL = $derived(type === 'intl-xl')
  const isDomestic = $derived(type === 'domestic')
  const questions = $derived<Step[]>(
    isXL
      ? ['kind', 'narrow', 'station', 'time']
      : kind && asksLastLeg(kind)
        ? ['kind', 'narrow', 'station', 'time', 'block', 'lastLeg']
        : ['kind', 'narrow', 'station', 'time', 'block'],
  )
  const narrow = $derived(kind ? narrowQuestions[kind] : null)
  const tripLabel = $derived(kind && type && rule ? tripName(kind, type, rule.short) : '')
  const position = $derived(questions.indexOf(step) + 1)

  const stationCode = $derived(station.trim().toUpperCase())
  const stationOk = $derived(/^[A-Z]{3}$/.test(stationCode))
  /** "MIA time"; an answer saved before the station question says "Sign-in station time". */
  const zoneLabel = $derived(
    stationOk ? `${stationCode} time` : `${isXL ? 'Departure' : 'Sign-in'} station time`,
  )

  const timeText = $derived(isXL ? departure : signIn)
  const timeValue = $derived(parseClock(timeText))
  const blockValue = $derived(parseDuration(block))

  const result = $derived.by(() => {
    if (!type || timeValue === null) return null
    if (!isXL && blockValue === null) return null
    return calculate({
      tripType: type,
      signIn: isXL ? 0 : timeValue,
      // The FA enters station time; it also picks the domestic band (user decision 2026-12-19).
      hbtOffset: 0,
      lastLeg: kind ? lastLegFor(kind, lastLeg) : 'domestic',
      lastLegBlock: blockValue ?? 0,
      departure: isXL ? timeValue : 0,
      fuelLanding: type === 'intl-mr' && fuelLanding,
    })
  })

  function persist() {
    writeJSON(SAVED_KEY, { kind, type, station: stationCode, signIn, departure, block, lastLeg })
  }

  function next() {
    const i = questions.indexOf(step)
    if (step === 'station' && !stationOk) return void (tried = true)
    if (step === 'time' && timeValue === null) return void (tried = true)
    if (step === 'block' && blockValue === null) return void (tried = true)
    tried = false
    step = i + 1 < questions.length ? questions[i + 1] : 'result'
    if (step === 'result') finish()
  }

  function back() {
    tried = false
    const i = questions.indexOf(step)
    step = step === 'result' ? questions[questions.length - 1] : questions[Math.max(0, i - 1)]
  }

  function chooseKind(k: FlyingKind) {
    // Keep the step 2 answer only when it still fits the new kind (for example NR for NIPD and Mixed).
    if (type && !typeFitsKind(k, type)) type = null
    kind = k
    step = 'narrow'
  }

  function chooseNarrow(t: TripType) {
    type = t
    step = 'station'
  }

  function chooseLastLeg(leg: LastLeg) {
    lastLeg = leg
    step = 'result'
    finish()
  }

  /** When the shown answer was made: kept from the saved answer when it is the same one. */
  let calculatedAt = $state<string | null>(readAnswers().dutyday?.at ?? null)

  function finish() {
    persist()
    if (!result?.ok || !rule || !kind) return
    const answer: LastAnswer = {
      appId: 'dutyday',
      label: 'Door closed by',
      value: result.clock,
      note: [
        zoneLabel,
        tripLabel,
        isXL ? `departs ${formatClock(timeValue ?? 0)}` : `sign-in ${formatClock(timeValue ?? 0)}`,
      ].join(' · '),
      state: 'info',
      at: new Date().toISOString(),
    }
    // Opening the tool again shows the same answer: keep its time (and a hidden Apps card hidden).
    const old = readAnswers().dutyday
    if (old && old.value === answer.value && old.note === answer.note) {
      calculatedAt = old.at
      return
    }
    saveAnswer(answer)
    calculatedAt = answer.at
  }

  // A change on the result screen (fuel landing) updates the saved last answer too.
  $effect(() => {
    void fuelLanding
    if (step === 'result') finish()
  })

  function edit(to: Step) {
    showCalc = false
    step = to
  }

  /** Start over: clear every answer, on the screen and in the saved answers. */
  function startOver() {
    kind = null
    type = null
    station = homeBase
    signIn = ''
    departure = ''
    block = ''
    lastLeg = null
    fuelLanding = false
    tried = false
    persist()
    edit('kind')
  }

  const titles: Record<Exclude<Step, 'result'>, string> = {
    kind: 'What kind of flying is in this duty period?',
    narrow: '',
    station: '',
    time: '',
    block: 'What is the block time of the last leg?',
    lastLeg: 'Is the last leg domestic or international?',
  }

  // Opened again after an answer (for example from the last-answer card): show that answer.
  // Read once at start on purpose; later changes must not jump the user to the result.
  if (readAnswers().dutyday !== undefined && untrack(() => result?.ok)) {
    step = 'result'
  }
</script>

{#snippet check(on: boolean)}
  <span class="check" aria-hidden="true">
    {#if on}<svg viewBox="0 0 24 24" width="20" height="20">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>{/if}
  </span>
{/snippet}

<div class="calc">
  {#if step !== 'result'}
    <div class="progress">
      {#if position > 1}
        <button type="button" class="back" onclick={back}>
          <Glyph name="chevronLeft" size={20} /> Back
        </button>
      {/if}
      <span class="count">
        Question {position}{step === 'kind' ? '' : ` of ${questions.length}`}
      </span>
    </div>
  {/if}

  {#if step === 'kind'}
    <h2 id="q-kind">{titles.kind}</h2>
    <p class="help">The flying in this duty period sets the type, not the sequence header.</p>
    <div class="group choices" role="radiogroup" aria-labelledby="q-kind">
      {#each kindChoices as k (k.kind)}
        <button
          type="button"
          role="radio"
          aria-checked={kind === k.kind}
          class="choice"
          onclick={() => chooseKind(k.kind)}
        >
          <span class="choice-text">
            <span class="choice-label">{k.label}</span>
            <span class="choice-desc">{k.description}</span>
          </span>
          {@render check(kind === k.kind)}
        </button>
      {/each}
    </div>
  {:else if step === 'narrow' && narrow}
    <h2 id="q-narrow">{narrow.title}</h2>
    <p class="help"><RefText text={narrow.help} /></p>
    <div class="group choices" role="radiogroup" aria-labelledby="q-narrow">
      {#each narrow.choices as c (c.type)}
        <button
          type="button"
          role="radio"
          aria-checked={type === c.type}
          class="choice"
          onclick={() => chooseNarrow(c.type)}
        >
          <span class="choice-text">
            <span class="choice-label">{c.label}</span>
            <span class="choice-desc">{c.description}</span>
          </span>
          {@render check(type === c.type)}
        </button>
      {/each}
    </div>
  {:else if step === 'station'}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        next()
      }}
    >
      <label for="q-station">
        <h2>
          {isXL
            ? 'Which station does the flight depart from?'
            : 'Which station did you sign in at?'}
        </h2>
      </label>
      <input
        id="q-station"
        class={['station', { invalid: tried && !stationOk }]}
        type="text"
        value={station}
        oninput={(e) => {
          // Letters only, in capitals. Set the field too: a rejected key must not stay on screen.
          station = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, '')
          e.currentTarget.value = station
        }}
        placeholder="MIA"
        maxlength="3"
        autocomplete="off"
        autocapitalize="characters"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="next"
        aria-describedby="h-station"
        aria-invalid={tried && !stationOk}
      />
      <p class="help" id="h-station">
        The 3-letter airport code. The answer shows the time there, like “17:45 MIA time”.
        {#if homeBase && station === homeBase}Your home base from Settings.{/if}
      </p>
      {#if tried && !stationOk}
        <p class="error" role="alert">Type a 3-letter airport code, like MIA.</p>
      {/if}
      <button type="submit" class="primary">Next</button>
    </form>
  {:else if step === 'time'}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        next()
      }}
    >
      <label for="q-time">
        <h2>
          {isXL ? 'When is the scheduled departure?' : 'What time did you sign in?'}
        </h2>
      </label>
      {#if isXL}
        <TimeField
          id="q-time"
          bind:value={departure}
          placeholder="22:15"
          describedby="h-time"
          invalid={tried && timeValue === null}
        />
        <p class="help" id="h-time">
          24-hour time in {stationOk ? stationCode : 'the departure station'}. For XL the limit is
          the scheduled duty plus 3:00.
        </p>
      {:else}
        <TimeField
          id="q-time"
          bind:value={signIn}
          placeholder="06:00"
          describedby="h-time"
          invalid={tried && timeValue === null}
        />
        <p class="help" id="h-time">
          24-hour time in {stationOk ? stationCode : 'the sign-in station'}. Type 4 digits, like
          0600.
          {#if isDomestic}<RefText
              text="Standby Reserve: use your standby report time (CBA 11.G)."
            />{/if}
        </p>
      {/if}
      {#if tried && timeValue === null}
        <p class="error" role="alert">Type a time from 00:00 to 23:59, like 0600.</p>
      {/if}

      {#if isDomestic}
        <p class="note">
          <RefText
            text="Enter the time at the sign-in station. CBA 11.F.2 sets the domestic limit by home base time, so away from base in another time zone the limit can differ."
          />
        </p>
      {/if}

      <button type="submit" class="primary">{isXL ? 'Show answer' : 'Next'}</button>
    </form>
  {:else if step === 'block'}
    <form
      onsubmit={(e) => {
        e.preventDefault()
        next()
      }}
    >
      <label for="q-block"><h2>{titles.block}</h2></label>
      <TimeField
        id="q-block"
        bind:value={block}
        placeholder="3:10"
        describedby="h-block"
        invalid={tried && blockValue === null}
      />
      <p class="help" id="h-block">Scheduled flying time, like 310 for 3 hours 10 minutes.</p>
      {#if tried && blockValue === null}
        <p class="error" role="alert">Type a block time like 310 or 1230.</p>
      {/if}
      <button type="submit" class="primary">
        {kind && asksLastLeg(kind) ? 'Next' : 'Show answer'}
      </button>
    </form>
  {:else if step === 'lastLeg'}
    <h2 id="q-leg">{titles.lastLeg}</h2>
    <p class="help">
      <RefText text="This sets the release time after block-in (CBA 11.N.4 and CBA 14.E)." />
    </p>
    <div class="group choices" role="radiogroup" aria-labelledby="q-leg">
      {#each [{ v: 'domestic', l: 'Domestic', d: 'Release 0:15 after block-in.' }, { v: 'international', l: 'International (IPD or NIPD)', d: 'Release 0:30 after block-in.' }] as o (o.v)}
        <button
          type="button"
          role="radio"
          aria-checked={lastLeg === o.v}
          class="choice"
          onclick={() => chooseLastLeg(o.v as LastLeg)}
        >
          <span class="choice-text">
            <span class="choice-label">{o.l}</span>
            <span class="choice-desc">{o.d}</span>
          </span>
          <span class="check" aria-hidden="true">
            {#if lastLeg === o.v}<svg viewBox="0 0 24 24" width="20" height="20">
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>{/if}
          </span>
        </button>
      {/each}
    </div>
  {:else if result && rule}
    {#if result.ok}
      <section class="answer" aria-labelledby="answer-label">
        <p class="answer-label" id="answer-label">Door closed by</p>
        <p class="answer-time">
          <span class="clock">{result.clock}</span>
          <span class="zone">{zoneLabel}</span>
        </p>
        <p class="answer-note">{tripLabel}</p>
        {#if calculatedAt}
          <p class="answer-when">
            <Glyph name="clock" size={14} />
            Calculated {formatWhen(new Date(calculatedAt), new Date())}
          </p>
        {/if}
      </section>

      {#if type === 'intl-mr'}
        <div class="group">
          <label class="row switch-row">
            <span>Operational fuel landing</span>
            <input type="checkbox" role="switch" class="switch" bind:checked={fuelLanding} />
          </label>
        </div>
      {/if}

      <h3 class="group-title">Your answers</h3>
      <div class="group">
        {#if kind && type}
          <button type="button" class="row link-row" onclick={() => edit('kind')}>
            <span>Flying</span><span class="value">{findKind(kind).short}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
          <button type="button" class="row link-row" onclick={() => edit('narrow')}>
            <span>{narrowQuestions[kind].row}</span>
            <span class="value">{narrowChoice(kind, type)?.label}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        {/if}
        {#if stationOk}
          <button type="button" class="row link-row" onclick={() => edit('station')}>
            <span>Station</span><span class="value">{stationCode}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        {/if}
        <button type="button" class="row link-row" onclick={() => edit('time')}>
          <span>{isXL ? 'Departure' : 'Sign-in'}</span>
          <span class="value">
            {formatClock(timeValue ?? 0)}
          </span>
          <Glyph name="chevronRight" size={16} />
        </button>
        {#if !isXL}
          <button type="button" class="row link-row" onclick={() => edit('block')}>
            <span>Last leg block</span><span class="value">{block}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        {/if}
        {#if kind && asksLastLeg(kind)}
          <button type="button" class="row link-row" onclick={() => edit('lastLeg')}>
            <span>Last leg</span>
            <span class="value">{lastLeg === 'domestic' ? 'Domestic' : 'International'}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        {/if}
      </div>

      <div class="group calc-group">
        <button
          type="button"
          class="row toggle"
          aria-expanded={showCalc}
          aria-controls="calc-steps"
          onclick={() => (showCalc = !showCalc)}
        >
          <span>Show calculation</span>
          <span class={['chev', { open: showCalc }]}><Glyph name="chevronRight" size={16} /></span>
        </button>
        {#if showCalc}
          <ol class="steps" id="calc-steps">
            {#each result.steps as s, i (i)}
              <li class={['step', { total: s.op === '=' }]}>
                <span class="op" aria-hidden="true">{s.op}</span>
                <span class="step-text">
                  <span class="visually-hidden">
                    {s.op === '+' ? 'plus' : s.op === '−' ? 'minus' : s.op === '=' ? 'equals' : ''}
                  </span>
                  {s.label}
                  {#if s.ref}<span class="ref"><RefText text={s.ref} /></span>{/if}
                </span>
                <span class="step-value">
                  {s.value}
                </span>
              </li>
            {/each}
          </ol>
        {/if}
      </div>

      {#if result.notes.length > 0}
        <ul class="notes">
          {#each result.notes as n (n)}<li><RefText text={n} /></li>{/each}
        </ul>
      {/if}

      <p class="fine">Check important answers with the contract, the Union, or Crew Scheduling.</p>
      <button type="button" class="secondary" onclick={startOver}>Start over</button>
    {:else}
      <section class="problem" role="alert">
        <p class="problem-title">Check the block time</p>
        <p>{result.message}</p>
      </section>
      <button type="button" class="primary" onclick={() => edit('block')}>Change block time</button>
    {/if}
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

  .progress {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 44px;
    margin-top: calc(var(--space-2) * -1);
  }

  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    margin-left: -6px;
    border: 0;
    background: none;
    color: var(--tint);
    font-size: var(--fs-body);
  }

  .count {
    margin-left: auto;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  h2 {
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  label h2 {
    margin-bottom: var(--space-1);
  }

  .help,
  .note {
    margin-top: calc(var(--space-2) * -1);
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .note {
    font-size: var(--fs-footnote);
    margin-inline: var(--space-4);
  }

  .error {
    margin-top: calc(var(--space-2) * -1);
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--illegal);
  }

  /* Settings-style inset group */
  .group {
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    min-height: 48px;
    padding: 11px var(--space-4);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-body);
    text-align: left;
  }

  .row + .row,
  .choice + .choice {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 60px;
    padding: 12px var(--space-4);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
  }

  .choice:active,
  .link-row:active,
  .toggle:active {
    background: var(--field);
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
    width: 20px;
    color: var(--tint);
  }

  .primary,
  .secondary {
    width: 100%;
    min-height: 54px;
    border: 0;
    border-radius: var(--radius-field);
    font-size: var(--fs-body);
    font-weight: 600;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .primary {
    margin-top: var(--space-2);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
  }

  .secondary {
    background: var(--field);
    color: var(--tint);
  }

  .primary:active,
  .secondary:active {
    transform: scale(0.97);
  }

  /* iOS-style switch */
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

  /* The answer: the one number the user came for, as large as Clock shows a time. */
  .answer {
    display: grid;
    justify-items: center;
    gap: var(--space-1);
    padding: var(--space-5) var(--space-4) var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    text-align: center;
  }

  .answer-label {
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink-2);
  }

  /* With large text the zone chip goes under the time when the row has no room. */
  .answer-time {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: baseline;
    gap: var(--space-1) var(--space-2);
  }

  /* No wider than the screen at the largest text size. */
  .clock {
    font-size: min(var(--fs-hero), 25vw);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }

  .answer-when {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-top: var(--space-2);
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .zone {
    white-space: nowrap;
    padding: 3px 10px;
    border-radius: 999px;
    background: var(--field);
    font-size: var(--fs-subhead);
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  /* Same card as the big time field (shell/TimeField.svelte), with letters. */
  .station {
    width: 100%;
    min-height: 88px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    color: var(--ink);
    font-family: var(--font);
    font-size: var(--fs-hero-input, 3.5rem);
    font-weight: 300;
    letter-spacing: 0.08em;
    text-align: center;
    text-transform: uppercase;
    caret-color: var(--tint);
  }

  .station::placeholder {
    color: var(--ink-2);
    opacity: 0.45;
  }

  .station:focus {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .station.invalid {
    outline: 2px solid var(--illegal);
    outline-offset: 2px;
  }

  .answer-note {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .group-title {
    margin: var(--space-2) var(--space-4) calc(var(--space-2) * -1);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .link-row {
    color: var(--ink);
  }

  .link-row > :global(svg),
  .chev {
    flex: none;
    color: var(--ink-2);
  }

  .link-row .value {
    margin-left: auto;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .chev {
    display: grid;
    transition: transform var(--dur-state) var(--ease-out);
  }

  .chev.open {
    transform: rotate(90deg);
  }

  .toggle {
    color: var(--tint);
    font-weight: 600;
  }

  .steps {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .step {
    display: grid;
    grid-template-columns: 18px 1fr auto;
    align-items: baseline;
    gap: var(--space-2);
    padding: 10px var(--space-4);
    box-shadow: 0 -0.5px 0 var(--separator);
    font-size: var(--fs-body);
  }

  .step.total {
    font-weight: 600;
  }

  .op {
    color: var(--ink-2);
    font-weight: 600;
    text-align: center;
  }

  .step-text {
    display: grid;
    gap: 1px;
  }

  .ref {
    font-size: var(--fs-footnote);
    font-weight: 400;
    color: var(--ink-2);
  }

  .step-value {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  .notes {
    display: grid;
    gap: var(--space-2);
    margin: 0 var(--space-4);
    padding: 0;
    list-style: none;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .fine {
    margin: 0 var(--space-4);
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .problem {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--illegal-bg);
    color: var(--ink);
  }

  .problem-title {
    font-weight: 700;
    color: var(--illegal);
  }
</style>
