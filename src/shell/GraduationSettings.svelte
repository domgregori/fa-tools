<script lang="ts">
  import { readGraduationDate, writeGraduationDate } from '../apps/payrate/graduation'
  import { ordinal, parseDate, yearOfService } from '../apps/payrate/rates'
  import RefText from './RefText.svelte'

  // Settings → Pay Rate: the graduation date gives the year of service (src/apps/payrate).
  let graduated = $state(readGraduationDate())

  const year = $derived.by(() => {
    const d = parseDate(graduated)
    return d ? yearOfService(d, new Date()) : null
  })

  const status = $derived(
    graduated === ''
      ? 'Not set: choose your year in Pay Rate.'
      : year === null
        ? 'This date is after today.'
        : `${ordinal(year)}${year === 13 ? ' or later' : ''} year of service.`,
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
</div>
<p class="group-note">
  <span class="status" role="status">{status}</span>
  <RefText
    text="The day you graduated as a flight attendant: the years of service for pay count from it (CBA 20.B.1). Your rate goes up on each anniversary. It stays on this phone and goes in the settings link."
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

  .status {
    display: block;
    margin-bottom: 4px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
