<script lang="ts">
  import type { Inline } from '../lib/news'

  let { content }: { content: Inline[] } = $props()
</script>

<!-- prettier-ignore -->
{#each content as part, i (i)}{#if part.kind === 'bold'}<strong>{part.text}</strong>{:else if part.kind === 'link'}<a href={part.href} target={part.href.startsWith('https://') ? '_blank' : undefined} rel={part.href.startsWith('https://') ? 'noopener noreferrer' : undefined}>{part.text}</a>{:else}{part.text}{/if}{/each}
