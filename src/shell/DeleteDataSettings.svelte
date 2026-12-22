<script lang="ts">
  import { clearAllData } from '../lib/storage'
  import Popup from './Popup.svelte'

  // Settings → Delete All Data: a confirmation, then the app starts again as new.
  let asking = $state(false)

  function deleteAll() {
    clearAllData()
    // Start again on Apps, with nothing saved (the Welcome shows again).
    location.hash = '#/'
    location.reload()
  }
</script>

<h2 class="group-title" id="set-delete">Data</h2>
<div class="group" role="group" aria-labelledby="set-delete">
  <button type="button" class="row delete" onclick={() => (asking = true)}>
    Delete All Data
  </button>
</div>
<p class="group-note">
  Deletes everything FA Tools keeps on this phone. Save a settings link first if you want to keep
  your settings.
</p>

{#if asking}
  <Popup label="Delete all data" title="Delete all data?" onClose={() => (asking = false)}>
    <p class="text">
      This deletes your settings, favorites, home base, graduation date, CS login, pins, saved
      inputs and answer cards from this phone. You cannot undo this.
    </p>
    {#snippet actions(close)}
      <div class="buttons">
        <button type="button" class="cancel" onclick={close}>Cancel</button>
        <button type="button" class="confirm" onclick={deleteAll}>Delete</button>
      </div>
    {/snippet}
  </Popup>
{/if}

<style>
  /* A destructive row, as on iOS: red text. */
  .delete {
    width: 100%;
    border: 0;
    background: none;
    color: var(--illegal);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .delete:active {
    background: var(--field);
  }

  .delete:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .text {
    margin: 0;
    line-height: 1.45;
    color: var(--ink-2);
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .cancel,
  .confirm {
    min-height: 50px;
    border: none;
    border-radius: var(--radius-field);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .cancel {
    background: var(--field);
    color: var(--tint);
  }

  /* Darker than the red text, so white text on it reads in dark mode too. */
  .confirm {
    background: color-mix(in srgb, var(--illegal) 80%, #000);
    color: #fff;
  }

  .cancel:active,
  .confirm:active {
    transform: scale(0.97);
  }

  .cancel:focus-visible,
  .confirm:focus-visible {
    outline: 3px solid var(--focus, var(--tint));
    outline-offset: 2px;
  }
</style>
