<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import RefText from '../../shell/RefText.svelte'
  import { readGraduationDate } from '../payrate/graduation'
  import { formatMoney, ordinal, parseDate } from '../payrate/rates'
  import type { Hi1 } from './hi1'
  import { BOARDING_CHOICES, estimatePay, type PayLine } from './pay'

  let { hi1 }: { hi1: Hi1 } = $props()

  // The graduation date of Pay Rate (set in Settings). Read only: HI1 Reader saves nothing.
  const graduated = parseDate(readGraduationDate())
  // Not saved: the on-board time changes with the aircraft (CBA 11.M and 14.F).
  let boarding = $state(35)

  const pay = $derived(estimatePay(hi1, graduated, boarding))

  const money = (cents: number) => (cents < 0 ? `-${formatMoney(-cents)}` : formatMoney(cents))
  const day = (d: Date) =>
    d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })
  const monthName = (d: Date) => d.toLocaleDateString('en-US', { month: 'long' })
</script>

{#if pay}
  <h2 class="group-title" id="h-pay">Your pay (estimate)</h2>

  {#if !graduated}
    <section class="notice" aria-labelledby="pay-notice">
      <p class="notice-title" id="pay-notice">Add your graduation date to see your pay</p>
      <p>Your hourly rate comes from your year of service. The per diem shows now.</p>
      <a class="notice-link" href="#/settings/pay-rate">
        Add in Settings <Glyph name="chevronRight" size={16} />
      </a>
    </section>
  {/if}

  <section class="pay" aria-labelledby="h-pay">
    <ul class="lines" aria-label="Pay">
      {#each pay.pay as line (line.id)}{@render row(line)}{/each}
    </ul>

    {#if pay.perDiem.length > 0}
      <h3 class="sub-title">Per diem</h3>
      <ul class="lines" aria-label="Per diem">
        {#each pay.perDiem as line (line.id)}{@render row(line)}{/each}
      </ul>
    {/if}

    <p class="total">
      <span>
        {pay.rate === null ? 'Total without the hourly pay' : `Total for ${monthName(pay.month)}`}
      </span>
      <b>{money(pay.total)}</b>
    </p>

    {#if pay.advance && pay.balance}
      <h3 class="sub-title">Paychecks</h3>
      <ul class="lines" aria-label="Paychecks">
        <li>
          <span class="text">
            <span class="label">{day(pay.advance.date)}</span>
            <span class="detail">37:30, half of the Reserve guarantee</span>
          </span>
          <span class="amount">{money(pay.advance.cents)}</span>
        </li>
        <li>
          <span class="text">
            <span class="label">{day(pay.balance.date)}</span>
            <span class="detail">The rest, with the per diem and premiums</span>
          </span>
          <span class="amount">{money(pay.balance.cents)}</span>
        </li>
      </ul>
    {/if}

    <label class="boarding">
      <span>Boarding time for each flight</span>
      <select bind:value={boarding}>
        {#each BOARDING_CHOICES as c (c.minutes)}<option value={c.minutes}>{c.label}</option>{/each}
      </select>
    </label>
  </section>

  <p class="note">
    {#if pay.rate !== null && pay.year !== null}
      Your rate: {formatMoney(pay.rate)} an hour, {ordinal(pay.year)} year, on 1 {monthName(
        pay.month,
      )}.
      {#if pay.rateChanges}Your rate changes during the month; the estimate uses the first rate.{/if}
    {/if}
    Before taxes and deductions. PPROJ already has the pay items that show in hours (for example GUARPREM
    and SIT TIME). Holiday pay uses the hours of each duty period on a Holiday Day. Boarding pay counts
    each flight you keep, not deadheads or cancelled flights. Paychecks on a bank holiday move to the
    business day before (the 30th) or after (the 15th). <RefText
      text="Rates from CBA 3, CBA 4.A and CBA 11.M."
    /> Check your pay statement.
  </p>
{/if}

{#snippet row(line: PayLine)}
  <li>
    <span class="text">
      <span class="label">{line.label}</span>
      <span class="detail">{line.detail}</span>
    </span>
    <span class="amount">{line.cents === null ? '—' : money(line.cents)}</span>
  </li>
{/snippet}

<style>
  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .notice {
    display: grid;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .notice p {
    margin: 0;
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

  .pay {
    padding: var(--space-1) var(--space-4) var(--space-3);
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .lines {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .lines li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: baseline;
    padding: 10px 0;
  }

  .lines li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  .label {
    font-size: var(--fs-body);
  }

  .detail {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .amount {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .sub-title {
    margin: var(--space-3) 0 0;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  .total {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
    margin: var(--space-2) 0 0;
    padding: var(--space-3) 0;
    border-top: 1px solid var(--separator);
    border-bottom: 1px solid var(--separator);
    font-size: var(--fs-body);
    font-weight: 600;
  }

  .total b {
    font-size: var(--fs-title);
    font-variant-numeric: tabular-nums;
  }

  .boarding {
    display: grid;
    gap: 6px;
    margin-top: var(--space-3);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  .boarding select {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    min-height: 44px;
    padding: 0 var(--space-2);
    border: 1px solid var(--separator);
    border-radius: 10px;
    background: none;
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-body);
    font-weight: 500;
  }

  .boarding select:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .note {
    margin: var(--space-2) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }
</style>
