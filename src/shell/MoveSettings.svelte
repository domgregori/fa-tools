<script lang="ts">
  import { appUrl, shareLink, type ShareResult } from '../lib/share'
  import {
    codeFromText,
    encodeSettings,
    importLink,
    linkFromText,
    readSettings,
  } from '../lib/transfer'
  import Glyph from './Glyph.svelte'

  // Settings → Move to a new phone. Share sends a link with the settings in it. Import takes
  // that link, pasted, for the case where the link opened in the browser and not in the app.
  let result = $state('')
  let importOpen = $state(false)
  let pasted = $state('')
  const code = $derived(codeFromText(pasted))
  const canPaste = typeof navigator.clipboard?.readText === 'function'

  const messages: Record<ShareResult, string> = {
    shared: 'Link sent.',
    copied: 'Link copied. Paste it in a message to yourself.',
    cancelled: '',
    failed: 'Could not share or copy the link.',
  }

  async function share() {
    const settings = readSettings()
    if (Object.keys(settings).length === 0) {
      result = 'There are no settings to share yet.'
      return
    }
    const url = importLink(
      appUrl(location.origin, import.meta.env.BASE_URL),
      await encodeSettings(settings),
    )
    result =
      messages[
        await shareLink(
          navigator,
          url,
          'My FA Tools settings. On the new phone, open this link, or copy it and paste it in FA Tools: Settings → Import settings.',
        )
      ]
  }

  async function paste() {
    try {
      pasted = linkFromText(await navigator.clipboard.readText())
    } catch {
      // Refused or empty: the user can paste in the field.
    }
  }

  // A paste in the field keeps only the link (the message around it goes).
  function onInput(e: Event) {
    if ((e as InputEvent).inputType === 'insertFromPaste') pasted = linkFromText(pasted)
  }

  function goImport() {
    if (code) location.hash = `#/import/${code}`
  }
</script>

<h2 class="group-title" id="move-title">Move to a new phone</h2>
<div class="group" role="group" aria-labelledby="move-title">
  <button type="button" class="row action" onclick={share}>
    <span class="lead-icon"><Glyph name="save" size={20} /></span>
    <span class="label">Save settings link</span>
  </button>
  <button
    type="button"
    class="row action"
    aria-expanded={importOpen}
    aria-controls="import-panel"
    onclick={() => (importOpen = !importOpen)}
  >
    <span class="lead-icon"><Glyph name="arrowDown" size={20} /></span>
    <span class="label">Import settings</span>
    <span class={['chevron', { open: importOpen }]}><Glyph name="chevronRight" size={18} /></span>
  </button>
  {#if importOpen}
    <div class="panel" id="import-panel">
      <label for="import-text">Paste your settings link</label>
      <textarea
        id="import-text"
        rows="3"
        bind:value={pasted}
        oninput={onInput}
        placeholder="https://…/#/import/1.…"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        aria-invalid={pasted.trim() !== '' && !code}
        aria-describedby="import-error"></textarea>
      <p class="error" id="import-error">
        {pasted.trim() !== '' && !code ? 'This is not a settings link. Copy all of the link.' : ''}
      </p>
      <div class="buttons">
        {#if canPaste}
          <button type="button" class="plain" onclick={paste}>Paste</button>
        {/if}
        <button type="button" class="primary" disabled={!code} onclick={goImport}>Next</button>
      </div>
    </div>
  {/if}
</div>
<p class="group-note">
  The link has all your settings embedded so you can import them on a different phone or after
  reinstalling. Text the link to yourself so you have your settings in the future.
</p>
<p class="result" role="status">{result}</p>

<style>
  .action {
    width: 100%;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    justify-content: flex-start;
    cursor: pointer;
  }

  .action:active {
    background: var(--field);
  }

  .action:focus-visible,
  textarea:focus-visible,
  .buttons button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .lead-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 7px;
    color: #fff;
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 60%), var(--button-fill);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.25);
  }

  .label {
    flex: 1;
    font-weight: 500;
  }

  .chevron {
    display: grid;
    color: var(--ink-2);
    transition: transform var(--dur-state) var(--ease-out);
  }

  .chevron.open {
    transform: rotate(90deg);
  }

  .panel {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4) var(--space-4);
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  label {
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  textarea {
    width: 100%;
    padding: 10px 12px;
    border: 0;
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-subhead);
    resize: vertical;
    word-break: break-all;
  }

  textarea[aria-invalid='true'] {
    box-shadow: inset 0 0 0 1.5px var(--illegal);
  }

  .error {
    min-height: 1.2em;
    margin: 0;
    font-size: var(--fs-footnote);
    color: var(--illegal);
  }

  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }

  .buttons button {
    min-height: 44px;
    padding: 0 var(--space-5);
    border: 0;
    border-radius: 999px;
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    cursor: pointer;
  }

  .plain {
    background: var(--field);
    color: var(--tint);
  }

  .primary {
    background: var(--button-fill);
    color: #fff;
  }

  .primary:disabled {
    background: var(--field);
    color: var(--ink-2);
    cursor: default;
  }

  .result {
    min-height: 1.3em;
    margin: var(--space-2) var(--space-4) 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }
</style>
