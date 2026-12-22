<script lang="ts">
  import chartText from '../../../content/flows/pay-protection.mmd?raw'
  import FlowGuide from '../../shell/FlowGuide.svelte'
  import { PAY_KINDS } from './kinds'
</script>

<FlowGuide
  path="content/flows/pay-protection.mmd"
  fallback={chartText}
  heading="Is your pay protected?"
  help="When you cannot legally fly a trip, or it is cancelled or changed, you may still be paid. Answer each question to find out. Tap an earlier answer to change it."
  kinds={PAY_KINDS}
/>
