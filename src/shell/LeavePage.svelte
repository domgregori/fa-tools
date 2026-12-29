<script lang="ts">
  import {
    daysNotCounted,
    daysOut,
    LEAVE_MAX,
    leaveMonths,
    readLeaveMonths,
    readLeaves,
    writeLeaveMonths,
    writeLeaves,
    type Leave,
    type LeaveKind,
  } from '../apps/payrate/graduation'
  import { parseDate } from '../apps/payrate/rates'
  import Glyph from './Glyph.svelte'
  import RefText from './RefText.svelte'
  import SectionPage from './SectionPage.svelte'

  // Settings → Unpaid leave months: works out the months from the leaves. The leaves stay on this
  // phone; only the total goes in the settings link (graduation.ts, transfer.ts).

  /** The leaves of the chart in CBA 25.O, and how much of each counts for longevity. */
  const GROUPS: { kind: LeaveKind; label: string }[] = [
    { kind: 'thirty', label: 'First 30 days count' },
    { kind: 'all', label: 'All of it counts' },
  ]
  const TYPES: { name: string; kind: LeaveKind }[] = [
    { name: 'Personal', kind: 'thirty' },
    { name: 'Medical', kind: 'thirty' },
    { name: 'Maternity, Paternity or Adoption', kind: 'thirty' },
    { name: 'Educational', kind: 'thirty' },
    { name: 'VLOA (bid leave)', kind: 'all' },
    { name: 'FMLA', kind: 'all' },
    { name: 'IOD', kind: 'all' },
    { name: 'Union', kind: 'all' },
    { name: 'Military', kind: 'all' },
    { name: 'Leave in lieu of furlough', kind: 'all' },
  ]

  interface Row {
    id: number
    type: string
    start: string
    end: string
  }

  let nextId = 1
  const blank = (): Row => ({ id: nextId++, type: TYPES[0].name, start: '', end: '' })
  const known = (type: string) => (TYPES.some((t) => t.name === type) ? type : TYPES[0].name)
  const stored = readLeaves()
  let rows = $state<Row[]>(
    stored.length
      ? stored.map((l) => ({ id: nextId++, type: known(l.type), start: l.start, end: l.end }))
      : [blank()],
  )
  // Each change is kept at once, so the leaves are there the next time.
  $effect(() => {
    writeLeaves(rows.map(({ type, start, end }) => ({ type, start, end })))
  })
  let saved = $state(readLeaveMonths())

  /** A row as a leave, or why it is not one yet. */
  function leaveOf(r: Row): Leave | string {
    const start = parseDate(r.start)
    const end = parseDate(r.end)
    if (!start || !end) return 'Enter the first and the last day out.'
    if (end < start) return 'The last day is before the first day.'
    const kind = TYPES.find((t) => t.name === r.type)?.kind ?? 'thirty'
    return { kind, start, end }
  }

  const leaves = $derived(rows.map(leaveOf))
  const ok = $derived(leaves.filter((l): l is Leave => typeof l !== 'string'))
  const notCounted = $derived(ok.reduce((sum, l) => sum + daysNotCounted(l), 0))
  const months = $derived(leaveMonths(ok))
  /** A row with only one of its dates, or the dates the wrong way: Save waits for a fix. */
  const unfinished = $derived(
    rows.some((r, i) => typeof leaves[i] === 'string' && (r.start !== '' || r.end !== '')),
  )

  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  function save() {
    writeLeaveMonths(months)
    saved = months
    location.hash = '#/settings/pay-rate'
  }
</script>

<SectionPage title="Unpaid Leave">
  <a class="back" href="#/settings/pay-rate"><Glyph name="chevronLeft" size={18} /> Settings</a>
  <p class="intro">
    <RefText
      text="On most unpaid leaves, only the first 30 days count for your pay rate and your vacation days a year. The rest moves your anniversary later (CBA 20.B.1, CBA 25.O). Enter each unpaid leave to find the months."
    />
  </p>

  {#each rows as r, i (r.id)}
    {@render leaveCard(r, i, leaves[i])}
  {/each}

  <button type="button" class="add" onclick={() => (rows = [...rows, blank()])}>
    <Glyph name="plus" size={18} /> Add a leave
  </button>

  <h2 class="group-title" id="leave-total">Unpaid leave months</h2>
  <div class="group total" role="group" aria-labelledby="leave-total">
    <div class="row">
      <span class="months" aria-live="polite">
        {months}<span class="unit">{months === 1 ? 'month' : 'months'}</span>
      </span>
    </div>
  </div>
  <p class="group-note">
    {plural(notCounted, 'day does', 'days do')} not count, to the nearest month.
    {#if months === LEAVE_MAX}The most is {LEAVE_MAX} months.{/if}
    Saved now: {plural(saved, 'month', 'months')}.
  </p>

  <button type="button" class="save" disabled={unfinished} onclick={save}>
    Save {plural(months, 'month', 'months')}
  </button>
  {#if unfinished}
    <p class="group-note">Finish or remove the leave with one date to save.</p>
  {/if}
  <p class="group-note">
    <RefText
      text="Pay Rate, Vacation and the other tools count your years from the later date."
    />
  </p>
</SectionPage>

{#snippet leaveCard(r: Row, i: number, leave: Leave | string)}
  <h2 class="group-title" id="leave-{r.id}">Leave {i + 1}</h2>
  <div class="group" role="group" aria-labelledby="leave-{r.id}">
    <label class="row field">
      <span class="label">Kind</span>
      <select bind:value={r.type}>
        {#each GROUPS as g (g.kind)}
          <optgroup label={g.label}>
            {#each TYPES.filter((t) => t.kind === g.kind) as t (t.name)}
              <option value={t.name}>{t.name}</option>
            {/each}
          </optgroup>
        {/each}
      </select>
    </label>
    <label class="row field">
      <span class="label">First day out</span>
      <input type="date" min="1960-01-01" bind:value={r.start} />
    </label>
    <label class="row field">
      <span class="label">Last day out</span>
      <input type="date" min="1960-01-01" bind:value={r.end} />
    </label>
    <div class="row result">
      <span class="what" aria-live="polite">
        {#if typeof leave === 'string'}
          <span class={{ problem: r.start !== '' && r.end !== '' }}>{leave}</span>
        {:else if leave.kind === 'all'}
          {plural(daysOut(leave), 'day', 'days')} out · all of it counts
        {:else}
          {plural(daysOut(leave), 'day', 'days')} out ·
          <strong>{plural(daysNotCounted(leave), 'day does', 'days do')} not count</strong>
        {/if}
      </span>
      {#if rows.length > 1}
        <button
          type="button"
          class="remove"
          aria-label="Remove leave {i + 1}"
          onclick={() => (rows = rows.filter((x) => x.id !== r.id))}
        >
          <Glyph name="clear" size={20} />
        </button>
      {/if}
    </div>
  </div>
{/snippet}

<style>
  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    margin-top: var(--space-2);
    color: var(--tint);
    text-decoration: none;
    font-size: var(--fs-body);
  }

  .intro {
    margin: var(--space-2) var(--space-1) 0;
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .field {
    gap: var(--space-2);
  }

  .label {
    flex: none;
  }

  input,
  select {
    flex: 1;
    min-width: 0;
    min-height: 32px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  select {
    text-align-last: right;
    appearance: none;
    color: var(--tint);
    cursor: pointer;
  }

  input::-webkit-date-and-time-value {
    text-align: right;
  }

  input:focus-visible,
  select:focus-visible,
  button:focus-visible,
  .back:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .result {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .result strong {
    color: var(--ink);
    font-weight: 600;
  }

  .problem {
    color: var(--illegal);
  }

  .remove {
    flex: none;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    margin: -6px -8px -6px 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }

  .add {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 44px;
    margin: var(--space-3) var(--space-4) 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-body);
    cursor: pointer;
  }

  .months {
    font-size: var(--fs-large-title);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .unit {
    margin-left: 6px;
    font-size: var(--fs-body);
    font-weight: 500;
    color: var(--ink-2);
  }

  .save {
    width: 100%;
    min-height: 50px;
    margin-top: var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font: inherit;
    font-size: var(--fs-body);
    font-weight: 600;
    cursor: pointer;
  }

  .save:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
