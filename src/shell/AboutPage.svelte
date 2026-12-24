<script lang="ts">
  import { NOTICE } from '../lib/links'
  import { shownApps } from '../apps/registry'
  import { devMode, versionTap } from '../lib/dev-mode.svelte'
  import { ISSUE_MAILTO } from '../lib/links'
  import SectionPage from './SectionPage.svelte'
  import ShareApp from './ShareApp.svelte'
  import MakerNote from './MakerNote.svelte'
  import { checkForUpdate, updateSW, type UpdateCheck } from '../lib/pwa'

  let checking = $state(false)
  let result = $state<UpdateCheck | null>(null)

  const messages: Record<UpdateCheck, string> = {
    available: 'A new version is ready.',
    current: 'You have the latest version.',
    offline: 'No connection. Try again when you are online.',
    unsupported:
      'This browser cannot check for updates here. Reload the page to get the latest version.',
    error: 'Could not reach the update server. Try again later.',
  }

  function tapVersion() {
    const now = versionTap()
    if (now !== null) devNote = now ? 'Dev mode on' : 'Dev mode off'
  }
  let devNote = $state('')

  async function check() {
    if (checking) return
    checking = true
    result = null
    result = await checkForUpdate()
    checking = false
  }
</script>

<SectionPage title="About">
  <MakerNote />

  <p class="issue">
    Found a bug? Have an idea? <a href={ISSUE_MAILTO}>Contact me here</a>. But please be mindful
    that I'm doing this in my spare time for free. Thanks!
  </p>

  <ShareApp row />

  <h2 class="group-title">This app</h2>
  <ul class="group">
    <!-- Not a button, and no hint: 6 taps turn dev mode on or off (lib/dev-mode.svelte.ts). -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
    <li class="row" onclick={tapVersion}>
      <span>Version</span><span class="value">{__APP_VERSION__}</span>
    </li>
    <li class="row">
      <span>Tools</span><span class="value">
        {shownApps(devMode.on).filter((a) => !a.last).length}
      </span>
    </li>
    <li class="row"><span>Updated</span><span class="value">{__BUILD_DATE__}</span></li>
    <li class="action-row">
      {#if result === 'available'}
        <button type="button" class="row action" onclick={() => void updateSW(true)}>
          Install Update and Reload
        </button>
      {:else}
        <button type="button" class="row action" onclick={check} disabled={checking}>
          {checking ? 'Checking…' : 'Check for Updates'}
        </button>
      {/if}
    </li>
  </ul>
  <p class={['check-status', result]} role="status">
    {result ? messages[result] : devNote}
  </p>

  <h2 class="group-title">Notice</h2>
  <ul class="group">
    <li class="row">
      <span>{NOTICE}</span>
    </li>
  </ul>
</SectionPage>

<style>
  /* Filled button with the early-iOS top light and a real shadow. */

  .action-row {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .action {
    width: 100%;
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
  }

  .action:active:not(:disabled) {
    background: var(--field);
  }

  .action:disabled {
    color: var(--ink-2);
  }

  .check-status {
    min-height: 1.4em;
    margin: var(--space-2) var(--space-4) 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .check-status.available {
    color: var(--tint);
    font-weight: 600;
  }

  .issue {
    margin: var(--space-3) var(--space-4) 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .issue a {
    color: var(--tint);
    font-weight: 600;
    text-decoration: none;
  }
</style>
