<script lang="ts">
  import { NOTICE } from '../lib/links'
  import MakerNote from './MakerNote.svelte'
  import Popup from './Popup.svelte'

  let { onClose }: { onClose: () => void } = $props()
</script>

<Popup label="Welcome" title="Welcome to FA Tools" action="Get Started" {onClose}>
  <MakerNote plain onDonate={onClose} />
  <p class="notice"><strong>Notice:</strong> {NOTICE}</p>
</Popup>

<style>
  /* Under the maker's note, apart from it: plain app text, not the handwritten face. */
  .notice {
    margin: var(--space-4) 0 0;
    padding-top: var(--space-4);
    border-top: 0.5px solid var(--separator);
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .notice strong {
    color: var(--ink);
    font-weight: 600;
  }
</style>
