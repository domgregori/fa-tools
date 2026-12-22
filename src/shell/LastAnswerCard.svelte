<script lang="ts">
  import { findApp, iconStyle } from '../apps/registry'
  import type { LastAnswer } from '../lib/storage'
  import Glyph from './Glyph.svelte'
  import { countdown as countdownOf } from '../lib/countdown'

  // The card only: the list on Apps (HomeCards) moves it, hides it and handles the gestures.
  let { answer }: { answer: LastAnswer } = $props()

  const app = $derived(findApp(answer.appId))
  const items = $derived(answer.items ?? [])
  // The countdown line (Boarding Calc): it updates every 15 seconds while it shows.
  let now = $state(new Date())
  $effect(() => {
    if (!answer.countdown) return
    const timer = setInterval(() => (now = new Date()), 15_000)
    return () => clearInterval(timer)
  })
  const countdown = $derived(
    answer.countdown
      ? countdownOf(now, answer.countdown.to, answer.countdown.end, answer.countdown.labels)
      : null,
  )
  const stateText = $derived(
    answer.state === 'legal' ? 'Legal' : answer.state === 'illegal' ? 'Illegal' : '',
  )
</script>

{#if app}
  <a class="card" href={`#/${app.id}`} draggable="false">
    <span class="head">
      <span class="mini" style={iconStyle(app.color)}>
        <Glyph name={app.glyph} size={14} />
      </span>
      <span class="name">{app.name}</span>
    </span>
    <span class={['body', { compact: items.length > 0 }]}>
      <span class="line">
        <span class="label">{answer.label}</span>
        <span class="value">{answer.value}</span>
      </span>
      {#if stateText}<span class="chip {answer.state}">{stateText}</span>{/if}
      {#if countdown}
        <span class={['countdown', { now: countdown.now }]}>
          <span class="cd-label">{countdown.label}</span>
          <span class="cd-value">{countdown.value}</span>
        </span>
      {/if}
    </span>
    {#if items.length > 0}
      <span class={['items', { many: items.length > 3 }]} style:--count={items.length}>
        {#each items as item (item.label)}
          <span class="item">
            <span class="item-label">{item.label}</span>
            <span class="item-value">{item.value}</span>
            {#if item.detail}<span class="item-detail">{item.detail}</span>{/if}
          </span>
        {/each}
      </span>
    {/if}
    <span class="note">{answer.note}</span>
  </a>
{/if}

<style>
  .card {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-4) 14px;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    color: var(--ink);
    text-decoration: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .card:active {
    transform: scale(0.985);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  .mini {
    width: calc(22px * var(--text-scale));
    height: calc(22px * var(--text-scale));
    border-radius: 6px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, var(--c1), var(--c2));
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4);
  }

  .mini :global(svg) {
    width: calc(14px * var(--text-scale));
    height: calc(14px * var(--text-scale));
  }

  .body {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .line {
    display: flex;
    flex-direction: column;
  }

  .label {
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .value {
    font-size: var(--fs-answer);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
  }

  .chip {
    flex: none;
    margin-bottom: 6px;
    padding: 5px 10px;
    border-radius: 999px;
    font-size: var(--fs-footnote);
    font-weight: 700;
  }

  .chip.legal {
    color: var(--legal);
    background: var(--legal-bg);
  }

  .chip.illegal {
    color: var(--illegal);
    background: var(--illegal-bg);
  }

  /* With small cards inside, the label and value sit on one line at a smaller size. */
  .body.compact .line {
    flex-direction: row;
    align-items: baseline;
    gap: var(--space-2);
  }

  .body.compact .value {
    font-size: var(--fs-title);
    letter-spacing: 0;
  }

  .items {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: var(--space-2);
  }

  /* With large text, four small cards make two rows of two, so their words do not break. */
  :global(:root[data-text-size='larger']) .items.many,
  :global(:root[data-text-size='largest']) .items.many {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .item {
    display: grid;
    gap: 1px;
    padding: var(--space-2) var(--space-2) 7px;
    border-radius: 12px;
    background: var(--field);
    font-variant-numeric: tabular-nums;
    min-width: 0;
  }

  .item-label {
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .item-value {
    font-size: var(--fs-subhead);
    font-weight: 700;
  }

  .item-detail {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  /* The countdown (Boarding Calc), at the right of the value. */
  .countdown {
    /* At the right; below the value when the line has no space for both. */
    margin-left: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    text-align: right;
  }

  .cd-label {
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  /* As large as the answer, so it reads from a distance. */
  .cd-value {
    font-size: var(--fs-answer);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.025em;
    font-variant-numeric: tabular-nums;
    color: var(--tint);
    white-space: nowrap;
  }

  .note {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }
</style>
