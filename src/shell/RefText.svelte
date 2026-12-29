<script lang="ts">
  import { highlightParts, splitRefs } from '../apps/cba/format'

  /**
   * Text where every "CBA x.y.z" becomes a link into the contract reader. `mark` is a search:
   * its words (or its '/r' pattern) get a soft marker, as in the search results.
   */
  let { text, mark = '' }: { text: string; mark?: string } = $props()

  const parts = $derived(splitRefs(text))
</script>

<!-- prettier-ignore -->
{#snippet marked(t: string)}{#if mark}{#each highlightParts(t, mark) as p, i (i)}{#if p.hit}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}{:else}{t}{/if}{/snippet}

<!-- prettier-ignore -->
{#each parts as part, i (i)}{#if 'ref' in part}<a class="ref" href="#/cba/{part.ref}">{@render marked(part.text)}</a>{:else}{@render marked(part.text)}{/if}{/each}

<style>
  .ref {
    color: var(--tint);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 2px;
    /* Small text links still get a usable target. */
    padding-block: 6px;
  }

  .ref:active {
    color: var(--tint-press);
  }

  /* The same marker as the search results in the contract list. */
  mark {
    padding: 0 1px;
    border-radius: 3px;
    background: color-mix(in srgb, #ffd60a 45%, transparent);
    color: inherit;
  }
</style>
