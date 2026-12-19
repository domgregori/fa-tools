<script lang="ts">
  import { apps } from '../apps/registry'
  import { DONATE_URL, ISSUE_MAILTO } from '../lib/links'
  import SectionPage from './SectionPage.svelte'
  import ShareApp from './ShareApp.svelte'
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

  async function check() {
    if (checking) return
    checking = true
    result = null
    result = await checkForUpdate()
    checking = false
  }
</script>

<SectionPage title="About">
  <section class="note" aria-label="From the maker">
    <p>
      Hey, I'm Dom. Made this app in my spare time to make our crazy lives a little easier. I'm an
      FA myself and did this as a side project, and it will always be free. But if you are feeling
      generous, you can donate below. Safe travels! :)
    </p>
    <a class="donate" href={DONATE_URL} target="_blank" rel="noopener noreferrer">
      Donate on Ko-fi
    </a>
  </section>

  <p class="issue">
    Found an issue? Have an idea? <a href={ISSUE_MAILTO}>Contact me here</a>. But please remember
    I'm doing this in my spare time for free. Thanks!
  </p>

  <ShareApp />

  <h2 class="group-title">This app</h2>
  <ul class="group">
    <li class="row"><span>Version</span><span class="value">{__APP_VERSION__}</span></li>
    <li class="row"><span>Tools</span><span class="value">{apps.length}</span></li>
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
  <p class={['check-status', result]} role="status">{result ? messages[result] : ''}</p>

  <h2 class="group-title">Important</h2>
  <ul class="group">
    <li class="row">
      <span>
        FA Tools is not an official American Airlines or APFA tool. Check important answers with the
        contract, the Union, or Crew Scheduling.
      </span>
    </li>
  </ul>
</SectionPage>

<style>
  .note {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    font-size: var(--fs-body);
    line-height: 1.45;
  }

  /* Filled button with the early-iOS top light and a real shadow. */
  .donate {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-weight: 600;
    text-decoration: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .donate:active {
    transform: scale(0.97);
  }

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
