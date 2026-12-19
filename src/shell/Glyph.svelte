<script lang="ts">
  import { glyphs, type GlyphName } from './glyphs'

  let {
    name,
    size = 24,
    filled = false,
  }: { name: GlyphName; size?: number; filled?: boolean } = $props()
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={filled ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={glyphs[name]} />
</svg>
