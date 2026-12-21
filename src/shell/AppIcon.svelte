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
    width: calc(62px * var(--text-scale));
    height: calc(62px * var(--text-scale));
    border-radius: calc(var(--radius-icon) * var(--text-scale));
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

  /* The glyph grows with Settings → Text size, like the tile. */
  .tile :global(svg) {
    width: calc(32px * var(--text-scale));
    height: calc(32px * var(--text-scale));
    position: relative;
    z-index: 1;
    filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.18));
  }

  .fav {
    position: absolute;
    top: -5px;
    right: -5px;
    z-index: 2;
    width: calc(20px * var(--text-scale));
    height: calc(20px * var(--text-scale));
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, #ffcc33, #f5a400);
    box-shadow:
      0 0 0 2px var(--bg-top),
      0 1px 2px rgb(0 0 0 / 0.25);
  }

  .fav :global(svg) {
    width: calc(11px * var(--text-scale));
    height: calc(11px * var(--text-scale));
  }

  .app:active .tile {
    transform: scale(0.93);
    filter: brightness(0.92);
  }

  .label {
    max-width: calc(84px * var(--text-scale));
    font-size: var(--fs-caption);
    font-weight: 500;
    line-height: 1.2;
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
