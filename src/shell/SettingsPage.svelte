<script lang="ts">
  import type { Appearance, TextSize } from '../lib/storage'
  import MoveSettings from './MoveSettings.svelte'
  import SectionPage from './SectionPage.svelte'

  let {
    appearance,
    onAppearance,
    textSize,
    onTextSize,
  }: {
    appearance: Appearance
    onAppearance: (value: Appearance) => void
    textSize: TextSize
    onTextSize: (value: TextSize) => void
  } = $props()

  /** Each step shows an "A" at the size it gives, so the row reads as a scale. */
  const sizes: { value: TextSize; label: string; px: number }[] = [
    { value: 'default', label: 'Default', px: 14 },
    { value: 'large', label: 'Large', px: 17 },
    { value: 'larger', label: 'Larger', px: 20 },
    { value: 'largest', label: 'Largest', px: 23 },
  ]

  const choices: { value: Appearance; label: string }[] = [
    { value: 'system', label: 'Match phone' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ]
</script>

<SectionPage title="Settings">
  <h2 class="group-title" id="appearance-title">Appearance</h2>
  <div class="group">
    <div class="row">
      <div class="segmented" role="radiogroup" aria-labelledby="appearance-title">
        {#each choices as choice (choice.value)}
          <button
            type="button"
            role="radio"
            aria-checked={appearance === choice.value}
            onclick={() => onAppearance(choice.value)}
          >
            {choice.label}
          </button>
        {/each}
      </div>
    </div>
  </div>
  <p class="group-note">
    Dark is easier on the eyes in a dark cabin or crew rest. Match phone follows your phone’s
    setting.
  </p>

  <h2 class="group-title" id="text-size-title">Text size</h2>
  <div class="group">
    <div class="row">
      <div class="segmented sizes" role="radiogroup" aria-labelledby="text-size-title">
        {#each sizes as size (size.value)}
          <button
            type="button"
            role="radio"
            aria-checked={textSize === size.value}
            aria-label={size.label}
            onclick={() => onTextSize(size.value)}
          >
            <span class="a" style:font-size="{size.px}px" aria-hidden="true">A</span>
          </button>
        {/each}
      </div>
    </div>
  </div>
  <p class="group-note">
    {sizes.find((s) => s.value === textSize)?.label ?? 'Default'}. Text and app icons grow together.
  </p>

  <MoveSettings />

  <p class="group-note more">Tools add their own settings here when they need them.</p>
</SectionPage>

<style>
  .segmented {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
    padding: 2px;
    border-radius: 9px;
    background: var(--field);
  }

  .segmented button {
    min-height: 36px;
    padding: 4px 6px;
    border: 0;
    border-radius: 7px;
    background: none;
    color: var(--ink);
    font-size: var(--fs-subhead);
    font-weight: 500;
    transition:
      background-color var(--dur-state) var(--ease-out),
      box-shadow var(--dur-state) var(--ease-out);
  }

  /* The selected segment is a raised chip: soft top light and a real shadow. */
  .segmented button[aria-checked='true'] {
    background: var(--segment-on);
    font-weight: 600;
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.12),
      0 1px 2px rgb(0 0 0 / 0.12),
      0 3px 8px rgb(0 0 0 / 0.08);
  }

  .sizes {
    grid-template-columns: repeat(4, 1fr);
  }

  /* Fixed px: the row shows the scale the same at each text size. */
  .sizes button {
    min-height: 44px;
  }

  .a {
    font-weight: 600;
    line-height: 1;
  }

  .more {
    margin-top: var(--space-6);
  }
</style>
