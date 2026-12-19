<script lang="ts">
  import type { NewsEntry } from '../lib/news'
  import Inlines from './Inlines.svelte'
  import Popup from './Popup.svelte'

  let { entry, onClose }: { entry: NewsEntry; onClose: () => void } = $props()
</script>

<Popup label="What's New" kicker="What's New" title={entry.titleText} {onClose}>
  <div class="news">
    {#each entry.blocks as block, i (i)}
      {#if block.kind === 'h'}
        <h3><Inlines content={block.content} /></h3>
      {:else if block.kind === 'list'}
        <ul>
          {#each block.items as item, j (j)}
            <li><Inlines content={item} /></li>
          {/each}
        </ul>
      {:else}
        <p><Inlines content={block.content} /></p>
      {/if}
    {/each}
  </div>
</Popup>

<style>
  .news {
    display: grid;
    gap: var(--space-3);
    font-size: var(--fs-body);
    line-height: 1.45;
  }

  .news :global(:is(p, ul, h3)) {
    margin: 0;
  }

  h3 {
    margin-top: var(--space-2) !important;
    font-size: var(--fs-body);
    font-weight: 700;
  }

  ul {
    display: grid;
    gap: var(--space-2);
    padding-left: 1.25em;
  }

  li::marker {
    color: var(--ink-2);
  }

  .news :global(a) {
    color: var(--tint);
    font-weight: 600;
  }
</style>
