<script lang="ts">
  import { iconStyle, type ToolApp } from '../apps/registry'
  import Glyph from './Glyph.svelte'

  let {
    app,
    showLabel = true,
    favorite = false,
  }: { app: ToolApp; showLabel?: boolean; favorite?: boolean } = $props()
</script>

<a class="app" href={`#/${app.id}`} aria-label={showLabel ? undefined : app.name}>
  <span class="tile" style={iconStyle(app.color)}>
    <Glyph name={app.glyph} size={32} />
    {#if favorite}<span class="fav">
        <Glyph name="star" size={11} filled /><span class="visually-hidden">, favorite</span>
      </span>{/if}
  </span>
  {#if showLabel}<span class="label">{app.name}</span>{/if}
</a>

<style>
  .app {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    color: var(--ink);
    text-decoration: none;
    border-radius: var(--radius-icon);
    -webkit-touch-callout: none;
  }

  /* The early-iOS hint: top light, thin highlight, real drop shadow. */
  .tile {
    position: relative;
    width: 62px;
    height: 62px;
    border-radius: var(--radius-icon);
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, var(--c1), var(--c2));
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.45),
      inset 0 -1px 0 rgb(0 0 0 / 0.12),
      0 4px 10px rgb(0 0 0 / 0.18),
      0 1px 2px rgb(0 0 0 / 0.2);
    transition:
      transform var(--dur-press) var(--ease-out),
      filter var(--dur-press) var(--ease-out);
  }

  .tile::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: linear-gradient(180deg, rgb(255 255 255 / 0.22), rgb(255 255 255 / 0) 55%);
    pointer-events: none;
  }

  .tile :global(svg) {
    position: relative;
    z-index: 1;
    filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.18));
  }

  .fav {
    position: absolute;
    top: -5px;
    right: -5px;
    z-index: 2;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, #ffcc33, #f5a400);
    box-shadow:
      0 0 0 2px var(--bg-top),
      0 1px 2px rgb(0 0 0 / 0.25);
  }

  .app:active .tile {
    transform: scale(0.93);
    filter: brightness(0.92);
  }

  .label {
    max-width: 84px;
    font-size: var(--fs-caption);
    font-weight: 500;
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
