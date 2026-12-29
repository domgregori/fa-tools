<script lang="ts" module>
  import codesCsv from '../../../content/codes/codes.csv?raw'
  import { cachedContent } from '../../lib/remote'
  import { payTone, readCodes, type DecsCode } from '../codes/codes'

  /** The Removal Codes data: the newest copy the Removal Codes tool has, else the built file. */
  function loadCodes(): DecsCode[] {
    try {
      return readCodes(cachedContent('content/codes/codes.csv', codesCsv))
    } catch {
      return readCodes(codesCsv)
    }
  }

  // The last text, in memory only (never in storage): a tap on a CBA link and Back keeps it.
  let lastText = ''
  let lastScroll = 0

  const MONTHS: Record<string, string> = {
    JAN: 'Jan',
    FEB: 'Feb',
    MAR: 'Mar',
    APR: 'Apr',
    MAY: 'May',
    JUN: 'Jun',
    JUL: 'Jul',
    AUG: 'Aug',
    SEP: 'Sep',
    OCT: 'Oct',
    NOV: 'Nov',
    DEC: 'Dec',
  }

  /** "31DEC26" → "31 Dec 2026"; "27DEC26/1406" → "27 Dec, 14:06". Else the text as it is. */
  function hi1Date(text: string): string {
    const m = /^(\d{2})([A-Z]{3})(\d{2})(?:\/(\d{2})(\d{2}))?$/.exec(text)
    if (!m || !MONTHS[m[2]]) return text
    const day = `${Number(m[1])} ${MONTHS[m[2]]}`
    return m[4] ? `${day}, ${m[4]}:${m[5]}` : `${day} 20${m[3]}`
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'
  import { formatMinutes, parseHi1, toMinutes, type Entry, type Hi1 } from './hi1'
  import { isHss, parseHss, type Hss } from './hss'
  import HssView from './HssView.svelte'
  import { readSaved, writeSaved } from './saved'
  import PayCard from './PayCard.svelte'
  import {
    COLUMN_INFO,
    FLIGHT_MARK,
    FOS_CODES,
    HEADER_INFO,
    itemInfo,
    type ItemInfo,
  } from './items'

  type Sequence = Extract<Entry, { kind: 'sequence' }>

  const codes = loadCodes()

  // The text as pasted stays in memory; the copy on this phone has no personal lines.
  let text = $state(lastText || readSaved())
  $effect(() => {
    lastText = text
    writeSaved(text)
  })

  // Back from a CBA link: go to the same place. The app scrolls to the top on each route
  // change, and its scroll event comes after this screen closes, so the listener keeps the old place.
  // On a slow phone the page can be short for a few frames, so try again until it gets there.
  onMount(() => {
    const target = lastScroll
    const until = performance.now() + 1000
    const go = () => {
      window.scrollTo(0, target)
      if (Math.abs(window.scrollY - target) > 1 && performance.now() < until)
        requestAnimationFrame(go)
    }
    if (text && target > 0) requestAnimationFrame(go)
    const keep = () => (lastScroll = window.scrollY)
    window.addEventListener('scroll', keep, { passive: true })
    return () => window.removeEventListener('scroll', keep)
  })
  let area = $state<HTMLTextAreaElement>()
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  // One box for both screens: the HSS (one sequence) has a "SEQ … BASE" line, the HI1 has not.
  const result = $derived.by((): { hi1?: Hi1; hss?: Hss; error?: string } => {
    if (text.trim() === '') return {}
    try {
      return isHss(text) ? { hss: parseHss(text) } : { hi1: parseHi1(text) }
    } catch {
      return { error: 'notHi1' }
    }
  })
  const hi1 = $derived(result.hi1)

  const field = (key: string) => hi1?.header.find((f) => f.key === key)
  /** The ST column: 61 is a Lineholder, 62 is a Reserve (FOS guide). */
  const status = $derived(hi1?.entries[0]?.st ?? '')
  const reserve = $derived(status === '62')
  const kept = $derived(
    (hi1?.entries ?? []).filter((e) => e.kind !== 'off' && !(e.kind === 'sequence' && e.removed)),
  )
  const removed = $derived(
    (hi1?.entries ?? []).filter((e): e is Sequence => e.kind === 'sequence' && e.removed),
  )
  const offDays = $derived((hi1?.entries ?? []).filter((e) => e.kind === 'off').map((e) => e.day))

  /** The three numbers at the top: for a Lineholder, credit and pay; for a Reserve, the guarantee. */
  const keys = $derived(reserve ? ['RSVCOT', 'GUAR ORIG', 'PNC'] : ['PROJ', 'GTD', 'PPROJ'])

  /** A Lineholder's sequences and pay items add up to PROJ (FOS guide: PROJ is the total credit). */
  const check = $derived.by(() => {
    if (!hi1 || reserve) return undefined
    const proj = toMinutes(field('PROJ')?.value ?? '')
    if (Number.isNaN(proj)) return undefined
    return { proj, total: hi1.creditTotal, diff: hi1.creditTotal - proj }
  })

  /** The meaning of an add or removal code: the Removal Codes data first, then the FOS guide. */
  function codeInfo(code: string, action: 'Add' | 'Removal') {
    const entry = codes.find((c) => c.code.toUpperCase() === code.toUpperCase())
    const uses = entry?.uses ?? []
    const use =
      uses.find((u) => u.action === action && u.source === 'common' && u.description) ??
      uses.find((u) => u.action === action && u.description) ??
      uses.find((u) => u.action === 'Both' && u.description)
    return {
      code,
      text: use?.description || FOS_CODES[code.toUpperCase()] || '',
      pay: use?.pay ?? '',
    }
  }

  /** The add and removal codes of a sequence, with their meaning. */
  const seqCodes = (s: Sequence) => [
    ...(s.add ? [{ ...codeInfo(s.add, 'Add'), label: s.training ? 'Training' : 'Added' }] : []),
    ...(s.rmv
      ? [
          {
            ...codeInfo(s.rmv, s.training ? 'Add' : 'Removal'),
            label: s.training ? 'Training' : 'Removed',
          },
        ]
      : []),
  ]

  const days = (s: Sequence) =>
    s.firstDay === s.lastDay ? `Day ${s.firstDay}` : `Days ${s.firstDay}–${s.lastDay}`
  const time = (t: string) => (/^\d{4}$/.test(t) ? `${t.slice(0, 2)}:${t.slice(2)}` : t)

  async function paste() {
    try {
      text = await navigator.clipboard.readText()
    } catch {
      area?.focus()
    }
  }
</script>

<div class="hi1">
  {#if result.hss}
    <HssView hss={result.hss} onClear={() => (text = '')} />
  {:else if !hi1}
    <section class="input">
      <label id="hi1-label" class="what" for="hi1-text">Your HI1 or HSS</label>
      <textarea
        id="hi1-text"
        bind:this={area}
        bind:value={text}
        rows="8"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="MONTH ENDING …"
        aria-describedby="hi1-help"
        aria-invalid={result.error ? 'true' : undefined}></textarea>
      {#if result.error}
        <p class="error" role="alert">
          This is not an HI1 or an HSS. Copy all of the text: for the HI1 from “MONTH ENDING” to
          “END OF DISPLAY”, for an HSS from the “SEQ” line to the last line.
        </p>
      {/if}
      <div class="actions">
        {#if canPaste}
          <button type="button" class="action primary" onclick={paste}>
            <Glyph name="copy" size={17} /> Paste
          </button>
        {/if}
        {#if text !== ''}
          <button type="button" class="action" onclick={() => (text = '')}>Clear</button>
        {/if}
      </div>
      <p class="help" id="hi1-help">
        Copy your HI1 (the month) or an HSS (one sequence) from FOS or Crew Portal and paste it
        here. FA Tools keeps the last one on this phone, without names, employee numbers or phone
        numbers, and does not send it anywhere. Clear removes it.
      </p>
    </section>
  {:else}
    <header class="month">
      <div>
        <h2>Month ending {hi1Date(hi1.monthEnding)}</h2>
        <p>
          As of {hi1Date(hi1.asOf)}{#if hi1.base}&nbsp;· {hi1.base}{/if}{#if status}&nbsp;· {reserve
              ? 'Reserve'
              : 'Lineholder'}{/if}
        </p>
      </div>
      <button type="button" class="action" onclick={() => (text = '')}>Read another</button>
    </header>

    <dl class="keys">
      {#each keys as key (key)}
        <div>
          <dt>{HEADER_INFO[key]?.title ?? key}</dt>
          <dd>{field(key)?.value ? formatMinutes(toMinutes(field(key)?.value ?? '')) : '—'}</dd>
          <span class="abbr">{key}</span>
        </div>
      {/each}
    </dl>

    {#if check}
      <p class={['check', { ok: check.diff === 0 }]} role="status">
        {#if check.diff === 0}
          <Glyph name="shield" size={18} />
          <span>
            Your sequences and pay items add up to <b>{formatMinutes(check.total)}</b>, the same as
            PROJ.
          </span>
        {:else}
          <Glyph name="info" size={18} />
          <span>
            Your sequences and pay items add up to <b>{formatMinutes(check.total)}</b>. PROJ is
            <b>{formatMinutes(check.proj)}</b> ({check.diff > 0 ? '+' : ''}{formatMinutes(
              check.diff,
            )}). Look at each sequence. If pay is missing, send a Direct Connect claim.
          </span>
        {/if}
      </p>
    {/if}

    <PayCard {hi1} />

    <h2 class="group-title" id="h-month">Your month</h2>
    {#if kept.length === 0}
      <p class="empty">Nothing is on your schedule this month.</p>
    {:else}
      <ul class="cards" aria-labelledby="h-month">
        {#each kept as e, i (i)}
          <li>
            {#if e.kind === 'sequence'}
              {@render sequence(e)}
            {:else if e.kind === 'item'}
              {@render item(e, itemInfo(e.name))}
            {:else if e.kind === 'duty'}
              <article class="card duty">
                <header>
                  <span class="day">Day {e.day}</span>
                  <h3>{e.name}</h3>
                  <span class="value">{time(e.from)}–{time(e.to)}</span>
                </header>
              </article>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    {#if offDays.length > 0}
      <p class="note">Days with nothing on the schedule: {offDays.join(', ')}.</p>
    {/if}

    {#if removed.length > 0}
      <h2 class="group-title" id="h-removed">Removed from your schedule</h2>
      <ul class="cards" aria-labelledby="h-removed">
        {#each removed as s, i (i)}
          <li>{@render sequence(s)}</li>
        {/each}
      </ul>
    {/if}

    <h2 class="group-title" id="h-header">All header fields</h2>
    <ul class="group" aria-labelledby="h-header">
      {#each hi1.header as f (f.key)}
        <li class="field">
          <span class="key">{f.key}</span>
          <span class="field-text">
            <span class="field-title">{HEADER_INFO[f.key]?.title ?? 'Not explained'}</span>
            {#if HEADER_INFO[f.key]}<span class="field-meaning">
                {HEADER_INFO[f.key].meaning}
              </span>{/if}
          </span>
          <span class="field-value">{f.code ? `${f.code} ` : ''}{f.value || '—'}</span>
        </li>
      {/each}
    </ul>

    {#if hi1.unread.length > 0}
      <h2 class="group-title" id="h-unread">Lines FA Tools cannot read</h2>
      <pre class="unread" aria-labelledby="h-unread">{hi1.unread.join('\n')}</pre>
    {/if}

    <p class="source">
      Meanings from the AA FOS guide (2018), the APFA Pay Information and Pay Guarantees pages, and
      the contract. “Not explained” means these sources do not give a meaning. Check your pay in FOS
      and Crew Portal.
    </p>
  {/if}
</div>

{#snippet item(e: Extract<Entry, { kind: 'item' }>, info: ItemInfo | undefined)}
  <article class="card item">
    <header>
      <span class="day">Day {e.day}</span>
      <h3>{info?.title ?? e.name}</h3>
      {#if e.numbers.grtr !== undefined}<span class="value">
          {formatMinutes(e.numbers.grtr)}
        </span>{/if}
    </header>
    {#if info}
      <p class="code-word">{e.name}</p>
      <p>{info.meaning}</p>
      {#if info.when}<p class="sub"><b>Shows:</b> {info.when}</p>{/if}
      {#if info.claim}<p class="sub"><b>Claim:</b> {info.claim}</p>{/if}
    {/if}
  </article>
{/snippet}

{#snippet sequence(s: Sequence)}
  <article class={['card', 'seq', { removed: s.removed }]} aria-label="Sequence {s.seq}">
    <header>
      <span class="day">{days(s)}</span>
      <h3>{s.training ? 'Training' : 'Sequence'} {s.seq}</h3>
      <span class="value">{formatMinutes(s.credit)}</span>
    </header>
    <p class="meta">
      {#if s.position}<span>{s.position}</span>{/if}
      {#if s.tafb !== undefined}<span>TAFB {formatMinutes(s.tafb)}</span>{/if}
      {#each s.layovers as l (l.city)}<span>{l.city} · {l.halfDays} half days</span>{/each}
    </p>
    {#each seqCodes(s) as c (c.label)}
      <p class="code">
        <span class={['badge', payTone(c.pay)]}>{c.label} · {c.code}</span>
        <span>{c.text || 'Not explained'}</span>
      </p>
    {/each}
    {#each s.info as i (i)}<p class="sub">{i}</p>{/each}
    {#if s.classes.length > 0}
      <ul class="classes" aria-label="Classes">
        {#each s.classes as c, i (i)}
          <li>Day {c.day} · {c.room} · {time(c.from)}–{time(c.to)}</li>
        {/each}
      </ul>
    {/if}
    {#if s.times.length > 0}
      <p class="sub">
        Times on the HI1: {s.times.map((t) => `day ${t.day} ${time(t.time)}`).join(', ')}
      </p>
    {/if}
    {#if s.flights.length > 0}
      <p class="flights">
        <span class="visually-hidden">Flights:</span>
        {#each s.flights as f, i (i)}
          <span class="flight" title={FLIGHT_MARK[f.mark] ?? undefined}>
            {f.mark && f.mark !== '-' ? f.mark : ''}{f.number}{#if FLIGHT_MARK[f.mark]}<span
                class="mark"
              >
                {FLIGHT_MARK[f.mark]}
              </span>{/if}
          </span>
        {/each}
      </p>
    {/if}
    {#if s.pt}
      <p class="sub">
        <b>Pay protection (PT):</b>
        {formatMinutes(s.pt)}. {COLUMN_INFO.PT}
      </p>
    {/if}
    {#each s.notes as n (n)}<p class="sub">{n}</p>{/each}
  </article>
{/snippet}

<style>
  .hi1 {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
  }

  .input {
    display: grid;
    gap: var(--space-3);
    margin: 0 var(--space-4);
  }

  .what {
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  /* The HI1 is fixed-width text, so it stays monospaced while it is edited. */
  textarea {
    width: 100%;
    min-height: 12rem;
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
    caret-color: var(--tint);
    resize: vertical;
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.08);
  }

  textarea:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  textarea[aria-invalid='true'] {
    box-shadow: inset 0 0 0 2px #e5352b;
  }

  .error {
    margin: 0;
    color: #d70015;
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .help,
  .note,
  .source {
    margin: 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .note {
    margin: var(--space-3) var(--space-4) 0;
  }

  .source {
    margin: var(--space-6) var(--space-4) 0;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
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

  .month .action {
    flex: none;
    white-space: nowrap;
  }

  .action.primary {
    background: var(--tint);
    color: #fff;
  }

  .action:active {
    opacity: 0.7;
  }

  .action:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .month {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    margin: 0 var(--space-4);
  }

  .month h2 {
    margin: 0;
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
  }

  .month p {
    margin: 2px 0 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .keys {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin: var(--space-4) 0 0;
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .keys div {
    display: grid;
    gap: 2px;
    padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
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

  .abbr {
    font-size: var(--fs-caption);
    color: var(--ink-2);
    letter-spacing: 0.04em;
  }

  .check {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    margin: var(--space-3) 0 0;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, #c27c00 14%, var(--card));
    font-size: var(--fs-subhead);
    line-height: 1.4;
  }

  .check.ok {
    background: color-mix(in srgb, #23a455 14%, var(--card));
  }

  .check :global(svg) {
    flex: none;
    margin-top: 1px;
    color: #c27c00;
  }

  .check.ok :global(svg) {
    color: #23a455;
  }

  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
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
    gap: 6px;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .card p {
    margin: 0;
    font-size: var(--fs-subhead);
    line-height: 1.4;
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

  .card.removed {
    background: color-mix(in srgb, var(--card) 60%, transparent);
  }

  .card.removed h3,
  .card.removed .value {
    color: var(--ink-2);
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .code {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px var(--space-2);
  }

  .badge {
    padding: 1px 8px;
    border-radius: 999px;
    font-size: var(--fs-footnote);
    font-weight: 700;
    color: #fff;
    background: var(--tone, #76767d);
  }

  .badge.paid {
    --tone: #23a455;
  }

  .badge.unpaid {
    --tone: #e5352b;
  }

  .badge.other {
    --tone: #c27c00;
  }

  .code-word {
    color: var(--ink-2);
    font-size: var(--fs-footnote) !important;
    letter-spacing: 0.04em;
  }

  .flights {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1, 4px);
  }

  .flight {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
    padding: 1px 8px;
    border-radius: 6px;
    background: var(--field);
    font-size: var(--fs-footnote);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .mark {
    font-weight: 500;
    color: var(--ink-2);
  }

  .classes {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .sub {
    color: var(--ink-2);
    font-size: var(--fs-footnote) !important;
  }

  .group {
    margin: 0;
    padding: 0;
    list-style: none;
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .group li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .field {
    display: grid;
    grid-template-columns: 5.5em minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: baseline;
    padding: 10px var(--space-4);
  }

  .key {
    font-size: var(--fs-footnote);
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  .field-text {
    display: grid;
    gap: 2px;
  }

  .field-title {
    font-size: var(--fs-subhead);
  }

  .field-meaning {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    line-height: 1.35;
  }

  .field-value {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .unread {
    margin: 0;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font:
      0.75rem/1.4 ui-monospace,
      SFMono-Regular,
      Menlo,
      Consolas,
      monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
