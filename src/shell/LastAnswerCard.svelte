<script lang="ts">
  import { findApp, iconStyle } from '../apps/registry'
  import type { LastAnswer } from '../lib/storage'
  import Glyph from './Glyph.svelte'

  let { answer }: { answer: LastAnswer } = $props()

  const app = $derived(findApp(answer.appId))
  const stateText = $derived(
    answer.state === 'legal' ? 'Legal' : answer.state === 'illegal' ? 'Illegal' : '',
  )
</script>

{#if app}
  <a class="card" href={`#/${app.id}`}>
    <span class="head">
      <span class="mini" style={iconStyle(app.color)}><Glyph name={app.glyph} size={14} /></span>
      <span class="name">{app.name}</span>
    </span>
    <span class="body">
      <span class="line">
        <span class="label">{answer.label}</span>
        <span class="value">{answer.value}</span>
      </span>
      {#if stateText}<span class="chip {answer.state}">{stateText}</span>{/if}
    </span>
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
    width: 22px;
    height: 22px;
    border-radius: 6px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, var(--c1), var(--c2));
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4);
  }

  .body {
    display: flex;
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

  .note {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }
</style>
