<script lang="ts">
  import { readHomeBase, writeHomeBase } from '../lib/home-base'
  import RefText from './RefText.svelte'

  // Settings → Home base: RAP Calc and Dutyday Calc start with it (src/lib/home-base.ts).
  let base = $state(readHomeBase())
  const ok = $derived(base === '' || /^[A-Z]{3}$/.test(base))
</script>

<h2 class="group-title" id="set-home-base">Home base</h2>
<div class="group" role="group" aria-labelledby="set-home-base">
  <label class="row field">
    <span class="label">Home base</span>
    <input
      type="text"
      value={base}
      oninput={(e) => {
        // Letters only, in capitals. Set the field too: a rejected key must not stay on screen.
        base = e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, '')
        e.currentTarget.value = base
        if (ok) writeHomeBase(base)
      }}
      placeholder="DFW"
      maxlength="3"
      autocomplete="off"
      autocapitalize="characters"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="done"
      aria-describedby="home-base-note"
      aria-invalid={!ok}
    />
  </label>
</div>
<p class="group-note" id="home-base-note">
  {#if !ok}
    <span class="status" role="status">Type the 3-letter code, like DFW.</span>
  {/if}
  <RefText text="Used in [RAP Calc](#/rap) and [Dutyday Calc](#/dutyday)." />
</p>

<style>
  .field {
    gap: var(--space-2);
  }

  .label {
    flex: none;
  }

  input {
    flex: 1;
    min-width: 0;
    min-height: 32px;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: right;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    caret-color: var(--tint);
  }

  input::placeholder {
    color: var(--ink-3, var(--ink-2));
  }

  input:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .status {
    display: block;
    margin-bottom: 4px;
    font-weight: 600;
    color: var(--illegal);
  }
</style>
