<script lang="ts">
  import {
    longevityStart,
    readGraduationDate,
    readLeaveMonths,
    writeGraduationDate,
  } from '../apps/payrate/graduation'
  import { formatDay, ordinal, parseDate, yearOfService } from '../apps/payrate/rates'
  import Glyph from './Glyph.svelte'
  import RefText from './RefText.svelte'

  // Settings → Pay Rate: the graduation date gives the year of service (src/apps/payrate), moved
  // later by the unpaid leave months (from the calculator at #/settings/leave).
  let graduated = $state(readGraduationDate())
  const leave = readLeaveMonths()

  const start = $derived.by(() => {
    const d = parseDate(graduated)
    return d ? longevityStart(d, leave) : null
  })
  const year = $derived(start ? yearOfService(start, new Date()) : null)

  const status = $derived(
    graduated === ''
      ? 'Not set: choose your year in Pay Rate.'
      : year === null
        ? 'This date is after today.'
        : `${ordinal(year)}${year === 13 ? ' or later' : ''} year of service${
            leave > 0 && start ? `, counted from ${formatDay(start)}` : ''
          }.`,
  )
</script>

<h2 class="group-title" id="set-pay-rate">Pay Rate</h2>
<div class="group" role="group" aria-labelledby="set-pay-rate">
  <label class="row field">
    <span class="label">Graduation date</span>
    <input
      type="date"
      min="1960-01-01"
      bind:value={graduated}
      onchange={() => writeGraduationDate(graduated)}
      oninput={() => writeGraduationDate(graduated)}
    />
  </label>
  <a class="row link" href="#/settings/leave">
    <span class="label">Unpaid leave months</span>
    <span class="value">{leave}</span>
    <span class="chevron" aria-hidden="true"><Glyph name="chevronRight" size={18} /></span>
  </a>
</div>
<p class="group-note">
  <span class="status" role="status">{status}</span>
  <RefText
    text="The day you graduated as a flight attendant: the years of service for pay count from it (CBA 20.B.1). Your rate goes up on each anniversary. Most unpaid leaves longer than 30 days move it later: find the months with Unpaid leave months. It stays on this phone and goes in the settings link."
  />
</p>

<style>
  .field {
    gap: var(--space-2);
  }

  .label {
    flex: none;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 32px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
    font-variant-numeric: tabular-nums;
    caret-color: var(--tint);
  }

  /* The date stays at the right, as the other values in Settings. */
  input::-webkit-date-and-time-value {
    text-align: right;
  }

  input:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .link {
    color: var(--ink);
    text-decoration: none;
  }

  .link .label {
    flex: 1;
  }

  .link .value {
    font-variant-numeric: tabular-nums;
  }

  .chevron {
    display: grid;
    margin-left: calc(var(--space-2) * -1);
    color: var(--ink-2);
  }

  .link:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .status {
    display: block;
    margin-bottom: 4px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
