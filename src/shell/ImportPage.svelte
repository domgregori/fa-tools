<script lang="ts">
  import { decodeSettings, describeSettings, writeSettings, type Settings } from '../lib/transfer'
  import SectionPage from './SectionPage.svelte'

  // #/import/<code>: what the settings link will change, then Import or Cancel. After Import the
  // page loads again at Apps, so every part of the app reads the new settings.
  let { code }: { code: string } = $props()

  /** undefined while the link is read; null when it is broken. */
  let data = $state<Settings | null | undefined>(undefined)

  $effect(() => {
    let current = true
    data = undefined
    void decodeSettings(code).then((d) => {
      if (current) data = d
    })
    return () => {
      current = false
    }
  })

  function leave() {
    history.replaceState(null, '', '#/')
  }

  let importing = $state(false)

  async function doImport() {
    if (!data || importing) return
    importing = true
    // The contract gives each pinned place its title and text. It loads only here and in the
    // reader, and it is in the app, so this works offline too.
    const { placeFor } = await import('../apps/cba/places')
    writeSettings(data, placeFor)
    leave()
    location.reload()
  }

  function cancel() {
    leave()
    dispatchEvent(new HashChangeEvent('hashchange'))
  }
</script>

<SectionPage title="Import settings">
  {#if data === undefined}
    <p class="lead" role="status">Reading the link…</p>
  {:else if data === null}
    <p class="lead">
      This settings link is broken or not complete. Copy all of the link, or make a new one on the
      old phone: Settings → Share settings link.
    </p>
    <div class="buttons">
      <button type="button" class="primary" onclick={cancel}>Go to Apps</button>
    </div>
  {:else}
    <p class="lead">This link sets these settings on this phone:</p>
    <ul class="group">
      {#each describeSettings(data) as line (line)}
        <li class="row">{line}</li>
      {/each}
    </ul>
    <p class="group-note">
      They replace the same settings on this phone. Your other settings and answers stay. If the app
      on your Home Screen does not get them, paste the link in the app: Settings → Import settings.
    </p>
    <div class="buttons">
      <button type="button" class="plain" onclick={cancel}>Cancel</button>
      <button type="button" class="primary" disabled={importing} onclick={doImport}>
        Import
      </button>
    </div>
  {/if}
</SectionPage>

<style>
  .lead {
    margin: var(--space-4) var(--space-1) var(--space-3);
    font-size: var(--fs-body);
    line-height: 1.4;
  }

  .buttons {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-top: var(--space-5);
  }

  .buttons button {
    min-height: 50px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-field);
    font: inherit;
    font-size: var(--fs-body);
    font-weight: 600;
    cursor: pointer;
  }

  .buttons button:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .plain {
    background: var(--field);
    color: var(--tint);
  }

  .primary {
    background: var(--button-fill);
    color: #fff;
  }
</style>
