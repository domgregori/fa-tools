<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { formatMinutes } from './hi1'
  import { checkRigs, type DutyPeriod, type Hss, type HssLeg } from './hss'
  import { HEADER_INFO } from './items'

  let { hss, onClear }: { hss: Hss; onClear: () => void } = $props()

  const check = $derived(checkRigs(hss))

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

  /** Each flight once: the scheduled row, with the actual row that follows it. */
  function flights(dp: DutyPeriod): Array<{ sked?: HssLeg; act?: HssLeg }> {
    const out: Array<{ sked?: HssLeg; act?: HssLeg }> = []
    for (const leg of dp.legs) {
      const last = out[out.length - 1]
      if (
        leg.kind === 'act' &&
        last?.sked &&
        !last.act &&
        last.sked.flight === leg.flight &&
        last.sked.day === leg.day
      )
        last.act = leg
      else out.push(leg.kind === 'act' ? { act: leg } : { sked: leg })
    }
    return out
  }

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
