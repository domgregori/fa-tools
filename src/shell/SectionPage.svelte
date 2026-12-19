<script lang="ts">
  import type { Snippet } from 'svelte'

  let { title, children }: { title: string; children: Snippet } = $props()
</script>

<div class="page">
  <h1>{title}</h1>
  {@render children()}
</div>

<style>
  .page {
    width: 100%;
    max-width: 560px;
    margin-inline: auto;
    padding: calc(var(--safe-top) + var(--space-5)) var(--space-4)
      calc(var(--tabbar-h) + var(--safe-bottom) + var(--space-6));
  }

  h1 {
    padding-inline: var(--space-1);
    font-size: var(--fs-large-title);
    font-weight: 700;
    letter-spacing: -0.012em;
    line-height: 1.15;
  }

  /* Settings-style inset grouped lists, shared by the section pages. */
  .page :global(.group-title) {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .page :global(.group) {
    list-style: none;
    margin: 0;
    padding: 0;
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .page :global(.row) {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 44px;
    padding: 11px var(--space-4);
    font-size: var(--fs-body);
  }

  .page :global(.row + .row) {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .page :global(.row .value) {
    color: var(--ink-2);
    text-align: right;
  }

  .page :global(.group-note) {
    margin: 6px var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }
</style>
