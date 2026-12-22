<script lang="ts">
  import type { InstallHint, InstallStep } from '../lib/install'
  import Glyph from './Glyph.svelte'

  let {
    hint,
    steps,
    onInstall,
    onDismiss,
  }: {
    hint: Exclude<InstallHint, null>
    steps: InstallStep[]
    onInstall: () => void
    onDismiss: () => void
  } = $props()

  /** Split "Tap **Share** now" into plain and bold parts (no HTML is injected). */
  function parts(text: string): { bold: boolean; text: string }[] {
    return text.split('**').map((t, i) => ({ bold: i % 2 === 1, text: t }))
  }
</script>

<section class="install" aria-labelledby="install-title">
  <div class="head">
    <img class="icon" src="{import.meta.env.BASE_URL}pwa-64x64.png" alt="" width="44" height="44" />
    <div>
      <h2 id="install-title">To use offline, add FA Tools to your Home Screen</h2>
      <p class="why">It opens like an app and works with no signal.</p>
    </div>
    <button type="button" class="close" onclick={onDismiss} aria-label="Hide install help">
      <Glyph name="clear" size={22} />
    </button>
  </div>

  {#if hint === 'prompt'}
    <button type="button" class="install-button" onclick={onInstall}>Install</button>
  {:else}
    <ol class="steps">
      {#each steps as step (step.text)}
        <li>
          <span class="step-icon"><Glyph name={step.glyph} size={20} /></span>
          <span>
            {#each parts(step.text) as part, k (k)}{#if part.bold}<strong>
                  {part.text}
                </strong>{:else}{part.text}{/if}{/each}
          </span>
        </li>
      {/each}
    </ol>
  {/if}
</section>

<style>
  .install {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
  }

  .head {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: start;
    gap: var(--space-3);
  }

  .icon {
    border-radius: 10px;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
  }

  h2 {
    font-size: var(--fs-body);
    font-weight: 600;
    line-height: 1.25;
  }

  .why {
    margin-top: 2px;
    font-size: var(--fs-subhead);
    line-height: 1.35;
    color: var(--ink-2);
  }

  .close {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin: -10px -10px 0 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
  }

  .install-button {
    min-height: 50px;
    border: 0;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-size: var(--fs-body);
    font-weight: 600;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .install-button:active {
    transform: scale(0.97);
  }

  /* The order matters here, so a numbered list; the icons show what to look for. */
  .steps {
    list-style: none;
    margin: 0;
    padding: 0;
    border-radius: var(--radius-group);
    background: var(--field);
  }

  .steps li {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 48px;
    padding: 10px var(--space-3);
    font-size: var(--fs-subhead);
    line-height: 1.35;
  }

  .steps li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .step-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: var(--card);
    color: var(--tint);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
  }

  strong {
    font-weight: 600;
  }
</style>
