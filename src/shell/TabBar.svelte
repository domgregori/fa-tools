<script lang="ts">
  import Glyph from './Glyph.svelte'
  import type { GlyphName } from './glyphs'
  import type { Section } from './sections'

  let { current }: { current: Section } = $props()

  const tabs: { id: Section; label: string; href: string; glyph: GlyphName }[] = [
    { id: 'apps', label: 'Apps', href: '#/', glyph: 'apps' },
    { id: 'settings', label: 'Settings', href: '#/settings', glyph: 'settings' },
    { id: 'about', label: 'About', href: '#/about', glyph: 'info' },
  ]
</script>

<nav class="tabbar" aria-label="Sections">
  {#each tabs as tab (tab.id)}
    <a class="tab" href={tab.href} aria-current={tab.id === current ? 'page' : undefined}>
      <Glyph name={tab.glyph} size={26} />
      <span>{tab.label}</span>
    </a>
  {/each}
</nav>

<style>
  /* Frosted bar with an inner top highlight: the early-iOS hint on chrome. */
  .tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    display: flex;
    justify-content: center;
    gap: var(--space-2);
    padding: 6px var(--space-2) calc(var(--safe-bottom) + 6px);
    background: linear-gradient(180deg, var(--bar-sheen), transparent 70%), var(--bar);
    -webkit-backdrop-filter: blur(24px) saturate(1.4);
    backdrop-filter: blur(24px) saturate(1.4);
    /* hairline, then a 1px light line under it: the early-iOS bevel */
    border-top: 0.5px solid var(--separator);
    box-shadow: inset 0 1px 0 var(--bar-edge);
  }

  .tab {
    flex: 0 1 120px;
    min-height: calc(49px * var(--text-scale));
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-radius: 10px;
    color: var(--ink-2);
    /* px times --text-scale: the labels and icons grow with Settings → Text size. */
    font-size: calc(10px * var(--text-scale));
    font-weight: 600;
    text-decoration: none;
    transition: color var(--dur-state) var(--ease-out);
  }

  .tab :global(svg) {
    width: calc(26px * var(--text-scale));
    height: calc(26px * var(--text-scale));
  }

  .tab[aria-current='page'] {
    color: var(--tint);
  }

  .tab:active {
    color: var(--tint-press);
  }

  /* Hidden while the Apps search field has focus (the keyboard is up). */
  :global(:root[data-search-focus]) .tabbar {
    display: none;
  }
</style>
