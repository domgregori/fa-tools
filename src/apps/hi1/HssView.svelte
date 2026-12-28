<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { formatMinutes } from './hi1'
  import { checkRigs, type Hss, type HssLeg } from './hss'
  import { HEADER_INFO } from './items'
  import { boardingLegs, pairFlights } from './boarding'
  import { seqPay } from './seqpay'
  import type { PayLine } from './pay'
  import RefText from '../../shell/RefText.svelte'
  import { readGraduationDate } from '../payrate/graduation'
  import {
    RATES,
    columnOn,
    formatMoney,
    parseDate,
    payCents,
    yearOfService,
  } from '../payrate/rates'

  let { hss, onClear }: { hss: Hss; onClear: () => void } = $props()

  const check = $derived(checkRigs(hss))

  // Boarding pay (CBA 3.D): half the hourly rate for the on-board minutes of each flight.
  // The HSS has no month, so the rate is your rate today (the graduation date in Settings).
  const graduated = parseDate(readGraduationDate())
  const today = new Date()
  const year = graduated ? yearOfService(graduated, today) : null
  const column = columnOn(today)
  const rate = year === null ? null : RATES[year - 1][column]
  const boarding = $derived(boardingLegs(hss))
  const boardingMinutes = $derived(boarding.reduce((sum, l) => sum + l.minutes, 0))
  const pay = $derived(seqPay(hss, rate, column, boarding, check))
  const SCOPE_NAME = { DOM: 'Domestic', NIPD: 'NIPD', IPD: 'IPD' } as const

  /** The RIG letters after P/C (APFA "Pay Guarantees (RIGs)"). */
  const PC_CODE: Record<string, string> = {
    D: 'deadhead',
    E: 'Duty RIG',
    F: 'Trip RIG',
    G: 'minimum day',
  }

  const GUARANTEES = [
    { key: 'flying', name: 'Flying', how: 'Greater of scheduled or actual, with deadheads' },
    { key: 'minDay', name: 'Minimum day', how: '5:00 for each duty period' },
    { key: 'dutyRig', name: 'Duty RIG', how: '1 hour for each 2 hours on duty' },
    { key: 'tripRig', name: 'Trip RIG', how: '1 hour for each 3.5 hours of TAFB' },
  ] as const

  const t = (m: number | undefined) => (m === undefined ? '—' : formatMinutes(m))
  /** "1140" → "11:40". */
  const clock = (hhmm: string) =>
    /^\d{4}$/.test(hhmm) ? `${hhmm.slice(0, 2)}:${hhmm.slice(2)}` : hhmm
  /** "1040/11" → "10:40, day 11". */
  const stamp = (s: string | undefined) => {
    const m = /^(\d{4})\/(\d{2})$/.exec(s ?? '')
    return m ? `${clock(m[1])}, day ${Number(m[2])}` : (s ?? '')
  }

  const flights = pairFlights

  const scope = $derived(
    hss.scope === 'INT' ? 'International' : hss.scope === 'DOM' ? 'Domestic' : '',
  )
  const source = $derived(
    [hss.sources.etb && 'ETB', hss.sources.tts && 'TTS', hss.sources.redFlag && 'Red Flag'].filter(
      Boolean,
    ),
  )
</script>

<header class="month">
  <div>
    <h2>Sequence {hss.seq}</h2>
    <p>
      {[hss.base, scope, hss.equipment && `Equipment ${hss.equipment}`]
        .filter(Boolean)
        .join(' · ')}{#if source.length > 0}&nbsp;· From {source.join(', ')}{/if}
    </p>
  </div>
  <button type="button" class="action" onclick={onClear}>Read another</button>
</header>

{#if hss.total}
  <dl class="keys">
    <div>
      <dt>Pay total</dt>
      <dd>{t(hss.total.ptl)}</dd>
      <span class="abbr">PTL</span>
    </div>
    <div>
      <dt>Total</dt>
      <dd>{t(hss.total.tl)}</dd>
      <span class="abbr">TL</span>
    </div>
    <div>
      <dt>Time away</dt>
      <dd>{t(hss.total.tafb)}</dd>
      <span class="abbr">TAFB</span>
    </div>
  </dl>
{/if}

{#if pay}
  <h2 class="group-title" id="h-seq-pay">
    Your pay <span class="estimate">Estimate</span>
  </h2>
  <section class="card" aria-labelledby="h-seq-pay">
    <ul class="rig-list">
      {#each pay.pay as line (line.id)}{@render payRow(line)}{/each}
      {#each pay.perDiem as line (line.id)}{@render payRow(line)}{/each}
      <li class="top">
        <span class="rig-name">Total for this sequence</span>
        <span class="value">{formatMoney(pay.total)}</span>
      </li>
    </ul>
    {#if rate === null}
      <p class="sub">
        Add your graduation date in <a href="#/settings/pay-rate">Settings</a> to see the hourly pay.
        The total has only the per diem and the fixed amounts.
      </p>
    {:else if year !== null}
      <p class="sub">Your rate today: {formatMoney(rate)} an hour, year {year}.</p>
    {/if}
    <p class="sub">
      <RefText
        text="Before taxes and deductions. International pay: $3.75 an hour for every segment of an IPD sequence, $3.00 an hour flown on NIPD flights (CBA 3.G). Not in the total: Holiday pay (the HSS has no month), position premium (CBA 3.C), Speaker pay (CBA 3.J) and holding time (CBA 3.E)."
      />
    </p>
  </section>
{/if}

{#snippet payRow(line: PayLine)}
  <li>
    <span class="rig-name">
      {line.label}
      <span class="rig-how">{line.detail}</span>
    </span>
    <span class="value">{line.cents === null ? '—' : formatMoney(line.cents)}</span>
  </li>
{/snippet}

{#if check}
  <h2 class="group-title" id="h-rigs">Pay guarantees</h2>
  <section class="card rigs" aria-labelledby="h-rigs">
    <ul class="rig-list">
      {#each GUARANTEES as g (g.key)}
        <li class={{ top: check.greatestName === g.key }}>
          <span class="rig-name">
            {g.name}
            <span class="rig-how">{g.how}</span>
          </span>
          <span class="value">{t(check[g.key])}</span>
        </li>
      {/each}
    </ul>
    <p class={['check', { ok: check.diff === 0, short: check.diff < 0 }]} role="status">
      {#if check.diff === 0}
        <Glyph name="shield" size={18} />
        <span>
          TL is <b>{t(check.tl)}</b>, the greatest of these guarantees ({GUARANTEES.find(
            (g) => g.key === check.greatestName,
          )?.name.toLowerCase()}).
        </span>
      {:else if check.diff < 0}
        <Glyph name="info" size={18} />
        <span>
          TL is <b>{t(check.tl)}</b>, {t(-check.diff)} less than the greatest guarantee ({t(
            check.greatest,
          )}). The minimum day can be paid as a separate line item (GUARPREM) on your HI1. If it is
          not there, send a Direct Connect claim.
        </span>
      {:else}
        <Glyph name="info" size={18} />
        <span>
          TL is <b>{t(check.tl)}</b>, {t(check.diff)} more than the greatest of these guarantees. It can
          include other pay.
        </span>
      {/if}
    </p>
    {#each check.sit as s, i (i)}
      <p class="sub">
        <b>Sit RIG:</b>
        {t(s.pay)} for {t(s.ground)} on the ground in {s.city} (1 minute for each 2 minutes after the
        first 2:30). For a Lineholder it shows on the HI2 near closeout as SIT TIME.
      </p>
    {/each}
    <p class="sub">
      An estimate from the APFA Pay Guarantees page. The greatest guarantee is paid; Sit RIG is paid
      in addition.
    </p>
  </section>
{/if}

{#if boarding.length > 0}
  <h2 class="group-title" id="h-boarding">Boarding pay</h2>
  <section class="card" aria-labelledby="h-boarding">
    <ul class="rig-list">
      {#each boarding as l, i (i)}
        <li>
          <span class="rig-name">
            {l.flight}
            {l.from} → {l.to}
            <span class="rig-how">
              {SCOPE_NAME[l.scope]}{l.aircraft ? `, ${l.aircraft}` : ''}{l.sure ? '' : '*'}
            </span>
          </span>
          <span class="value">{l.minutes} min</span>
        </li>
      {/each}
      <li class="top">
        <span class="rig-name">
          Boarding pay
          <span class="rig-how">
            {t(boardingMinutes)} × half of {rate === null ? 'your rate' : formatMoney(rate)}
          </span>
        </span>
        <span class="value">
          {rate === null ? '—' : formatMoney(payCents(boardingMinutes, rate / 2))}
        </span>
      </li>
    </ul>
    {#if rate === null}
      <p class="sub">
        Add your graduation date in <a href="#/settings/pay-rate">Settings</a> to see the pay.
      </p>
    {/if}
    {#if boarding.some((l) => !l.sure)}
      <p class="sub">
        * FA Tools does not know the aircraft of this flight: 35 minutes for 161 seats or more, 30
        minutes for less (A319, A320).
      </p>
    {/if}
    <p class="sub">
      <RefText
        text="On-board time: domestic 30 minutes (less than 161 seats) or 35 minutes (161 seats or more, or a widebody), NIPD 45, IPD 50 (CBA 11.M and CBA 14.F). Paid as pay no credit at half your rate today (CBA 3.D). Deadheads are not paid. A cancelled flight is paid only if you boarded it; FA Tools leaves cancelled flights out."
      />
    </p>
  </section>
{/if}

{#each hss.duties as dp, n (n)}
  <h2 class="group-title" id="h-dp{n}">
    Duty period {n + 1}{#if dp.legs[0]}&nbsp;· day {dp.legs[0].day}{/if}
  </h2>
  <section class="card" aria-labelledby="h-dp{n}">
    {#if dp.signIn || dp.release}
      <p class="times">
        <span><span class="label">Sign in</span> {stamp(dp.signIn)}</span>
        <span><span class="label">Release</span> {stamp(dp.release)}</span>
      </p>
    {/if}
    <ul class="legs">
      {#each flights(dp) as f, i (i)}
        {@render leg(f.sked, f.act)}
      {/each}
    </ul>
    <p class="dp-total">
      <span>{dp.valueKind === 'GTR' ? 'Greater' : 'Scheduled'} {t(dp.value)}</span>
      {#if dp.pc > 0}<span>
          + {t(dp.pc)}
          {PC_CODE[dp.pcCode] ?? `P/C ${dp.pcCode}`}
        </span>{/if}
      <span class="value">= {t(dp.tl)}</span>
    </p>
    <p class="meta">
      {#if dp.skdOnDuty !== undefined}<span>On duty {t(dp.skdOnDuty)} scheduled</span>{/if}
      {#if dp.actOnDuty !== undefined}<span>{t(dp.actOnDuty)} actual</span>{/if}
      {#if dp.actOdl ?? dp.skdOdl}<span>Layover {t(dp.actOdl ?? dp.skdOdl)}</span>{/if}
      {#if dp.halfDays}<span>{dp.halfDays.city} · {dp.halfDays.count} half days</span>{/if}
    </p>
  </section>
{/each}

{#if hss.expenses.length > 0 || hss.abSeq !== undefined}
  <h2 class="group-title" id="h-more">More</h2>
  <ul class="group" aria-labelledby="h-more">
    {#if hss.abSeq !== undefined}
      <li class="field">
        <span class="key">AB SEQ</span>
        <span class="field-title">Adjusted base value</span>
        <span class="field-value">{t(hss.abSeq)}</span>
      </li>
    {/if}
    {#each hss.expenses as e, i (i)}
      <li class="field">
        <span class="key">{e.key}</span>
        <span class="field-title">{HEADER_INFO[e.key]?.title ?? 'Expenses'}</span>
        <span class="field-value">{t(e.value)}</span>
      </li>
    {/each}
    {#if hss.understaffing !== undefined}
      <li class="field">
        <span class="key">U/S</span>
        <span class="field-title">Understaffing</span>
        <span class="field-value">{t(hss.understaffing)}</span>
      </li>
    {/if}
    {#each hss.flags as f (f)}
      <li class="field">
        <span class="key">{f}</span>
        <span class="field-title">
          {f === 'IPD' ? 'International Premium Destination' : 'Not explained'}
        </span>
        <span class="field-value"></span>
      </li>
    {/each}
  </ul>
{/if}

{#if hss.unread.length > 0}
  <h2 class="group-title" id="h-unread">Lines FA Tools cannot read</h2>
  <pre class="unread" aria-labelledby="h-unread">{hss.unread.join('\n')}</pre>
{/if}

<p class="source">
  Meanings from the AA FOS guide (2018) and the APFA Pay Guarantees (RIGs) page. FA Tools does not
  show the crew names of the HSS. Check your pay in FOS and Crew Portal.
</p>

{#snippet leg(sked: HssLeg | undefined, act: HssLeg | undefined)}
  {@render legRow(act ?? sked, sked, act)}
{/snippet}

{#snippet legRow(l: HssLeg | undefined, sked: HssLeg | undefined, act: HssLeg | undefined)}
  {#if l}
    <li class={['leg', { cancelled: l.cancelled }]}>
      <span class="flight">
        {l.deadhead ? `${l.deadhead} ` : ''}{l.flight}
        {#if l.deadhead}<span class="tag">Deadhead</span>{/if}
        {#if l.cancelled}<span class="tag warn">Cancelled</span>{/if}
        {#if l.code}<span class="tag">{l.code}</span>{/if}
      </span>
      <span class="route">
        {l.from}
        {clock((act ?? sked)?.dep ?? '')} → {l.to}
        {clock((act ?? sked)?.arr ?? '')}
        {#if act && sked && (act.dep !== sked.dep || act.arr !== sked.arr)}
          <span class="was">scheduled {clock(sked.dep)}–{clock(sked.arr)}</span>
        {/if}
      </span>
      <span class="block">
        {#if act?.fly !== undefined && !act.cancelled}{t(act.fly)} flown{:else if sked?.fly !== undefined}{t(
            sked.fly,
          )} scheduled{/if}
        {#if (act ?? sked)?.grd !== undefined}&nbsp;· ground {t((act ?? sked)?.grd)}{/if}
      </span>
    </li>
  {/if}
{/snippet}

<style>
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

  .action {
    flex: none;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .action:active {
    opacity: 0.7;
  }

  .action:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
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

  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .card {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .card p {
    margin: 0;
    font-size: var(--fs-subhead);
    line-height: 1.4;
  }

  #h-seq-pay {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  /* The same amber badge as the HI1 pay card. */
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

  .rig-list {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .rig-list li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-3);
    padding: 8px 0;
  }

  .rig-list li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .rig-name {
    display: grid;
    font-size: var(--fs-subhead);
  }

  .rig-how {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .rig-list li.top .rig-name,
  .rig-list li.top .value {
    font-weight: 700;
    color: var(--tint);
  }

  .value {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .check {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    padding: var(--space-3);
    border-radius: 12px;
    background: color-mix(in srgb, #c27c00 14%, var(--card));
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

  .sub {
    color: var(--ink-2);
    font-size: var(--fs-footnote) !important;
  }

  .times {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-4);
    font-variant-numeric: tabular-nums;
  }

  .label {
    color: var(--ink-2);
  }

  .legs {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .leg {
    display: grid;
    gap: 2px;
    padding: 8px 0;
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .leg + .leg {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .leg.cancelled .route,
  .leg.cancelled .block {
    color: var(--ink-2);
  }

  .flight {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px var(--space-2);
    font-weight: 700;
  }

  .tag {
    padding: 0 7px;
    border-radius: 6px;
    background: var(--field);
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .tag.warn {
    color: #fff;
    background: #e5352b;
  }

  .was,
  .block {
    color: var(--ink-2);
    font-size: var(--fs-footnote);
  }

  .was {
    display: block;
  }

  .dp-total {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-2);
    padding-top: var(--space-2);
    box-shadow: 0 -0.5px 0 var(--separator);
    font-variant-numeric: tabular-nums;
  }

  .dp-total .value {
    margin-left: auto;
  }

  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px var(--space-3);
    color: var(--ink-2);
    font-size: var(--fs-footnote) !important;
    font-variant-numeric: tabular-nums;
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
    grid-template-columns: 6.5em minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: baseline;
    padding: 10px var(--space-4);
  }

  .key {
    font-size: var(--fs-footnote);
    font-weight: 700;
    letter-spacing: 0.02em;
  }

  .field-title {
    font-size: var(--fs-subhead);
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

  .source {
    margin: var(--space-6) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }
</style>
