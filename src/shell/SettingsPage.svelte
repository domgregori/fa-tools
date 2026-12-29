<script lang="ts">
  import type { Appearance, TextSize } from '../lib/storage'
  import { tick } from 'svelte'
  import { flash } from '../lib/flash'
  import CsLoginSettings from './CsLoginSettings.svelte'
  import DeleteDataSettings from './DeleteDataSettings.svelte'
  import GraduationSettings from './GraduationSettings.svelte'
  import HomeBaseSettings from './HomeBaseSettings.svelte'
  import MoveSettings from './MoveSettings.svelte'
  import SectionPage from './SectionPage.svelte'

  let {
    appearance,
    onAppearance,
    textSize,
    onTextSize,
    focus = '',
  }: {
    appearance: Appearance
    onAppearance: (value: Appearance) => void
    textSize: TextSize
    onTextSize: (value: TextSize) => void
    /** '#/settings/cs-dial' opens Settings at that group (an in-app link from a tool). */
    focus?: string
  } = $props()

  $effect(() => {
    const id = focus
    if (!id) return
    void tick().then(() => {
      const title = document.getElementById(`set-${id}`)
      title?.scrollIntoView({ block: 'start' })
      // The group under the title pulses, so the eye finds it.
      flash(title?.nextElementSibling)
    })
  })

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
    {sizes.find((s) => s.value === textSize)?.label ?? 'Default'}.
  </p>

  <HomeBaseSettings />

  <GraduationSettings />

  <CsLoginSettings />

  <MoveSettings />

  <DeleteDataSettings />

  <p class="footer">
    <strong>Note:</strong> All data is saved on this phone, no data is collected or shared to the cloud.
  </p>
</SectionPage>

<style>
  /* The last line of Settings: where the data is. */
  .footer {
    margin: var(--space-6) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
    text-align: center;
  }

  .footer strong {
    color: var(--ink);
  }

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
</style>
