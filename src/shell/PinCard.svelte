<script lang="ts">
  import { findApp, iconStyle } from '../apps/registry'
  import { pinLabel, pinText, type CbaPin } from '../lib/pins'
  import Glyph from './Glyph.svelte'

  // The card only: the list on Apps (HomeCards) moves it, unpins it and handles the gestures.
  let { pin }: { pin: CbaPin } = $props()

  const cba = findApp('cba')
</script>

{#if cba}
  <a class="card" href="#/cba/{pin.addr}" draggable="false">
    <span class="head">
      <span class="mini" style={iconStyle(cba.color)}>
        <Glyph name={cba.glyph} size={14} />
      </span>
      <span class="app">{cba.name}</span>
      <Glyph name="pin" size={13} filled />
    </span>
    <span class="place">
      <span class="addr">{pinLabel(pin.addr)}</span>
      <span class="title">{pin.title}</span>
    </span>
    {#if pin.text}<span class="text">{pinText(pin.text)}</span>{/if}
  </a>
{/if}

<style>
  .card {
    display: grid;
    gap: 6px;
    padding: 14px var(--space-4);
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

  .app {
    flex: 1;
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

  .place {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 2px var(--space-2);
  }

  .addr {
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.15;
    font-variant-numeric: tabular-nums;
  }

  .title {
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink-2);
  }

  /* About two lines of the paragraph, so the card says what the place is about. */
  .text {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font-size: var(--fs-subhead);
    line-height: 1.35;
    color: var(--ink-2);
  }

  @media (prefers-reduced-motion: reduce) {
    .card {
      transition: none;
    }
  }
</style>
