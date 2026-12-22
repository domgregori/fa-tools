<script lang="ts">
  import chartText from '../../../content/flows/hbr-doubleup.mmd?raw'
  import FlowGuide from '../../shell/FlowGuide.svelte'
  import { HBR_KINDS } from './kinds'
</script>

<FlowGuide
  path="content/flows/hbr-doubleup.mmd"
  fallback={chartText}
  heading="Rest, double ups and VE"
  help="See your home base rest and how far you can waive it, the limits of a double up, and what a voluntary extension pays. Answer each question. Tap an earlier answer to change it."
  kinds={HBR_KINDS}
/>
