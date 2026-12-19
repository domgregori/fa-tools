<script lang="ts">
  import { splitRefs } from '../apps/cba/format'

  /** Text where every "CBA x.y.z" becomes a link into the contract reader. */
  let { text }: { text: string } = $props()

  const parts = $derived(splitRefs(text))
</script>

<!-- prettier-ignore -->
{#each parts as part, i (i)}{#if 'ref' in part}<a class="ref" href="#/cba/{part.ref}">{part.text}</a>{:else}{part.text}{/if}{/each}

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
</style>
