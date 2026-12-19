<script lang="ts">
  import MakerNote from './MakerNote.svelte'
  import Popup from './Popup.svelte'

  let { onClose }: { onClose: () => void } = $props()
</script>

<Popup label="Welcome" title="Welcome to FA Tools" action="Get Started" {onClose}>
  <MakerNote plain />
</Popup>
