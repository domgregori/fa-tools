<script lang="ts">
  import type { Platform } from '../../lib/links'
  import Glyph from '../../shell/Glyph.svelte'
  import Popup from '../../shell/Popup.svelte'
  import { loginReady, type CsLogin } from './login'
  import { dialHref, keysText, type AskOption, type Choice } from './tree'

  // What happens on the call, step by step, before the call starts. The words follow the phone:
  // iPhone shows a Dial button on the call screen; Android asks "Send the following tones?".
  let {
    choice,
    phone,
    dial,
    login,
    platform,
    onClose,
  }: {
    choice: Choice
    phone: string
    dial: string
    login: CsLogin | null
    platform: Platform
    onClose: () => void
  } = $props()

  const ready = $derived(loginReady(login))
  // With a value CS asks for (the fleet type), the keys before it and the keys after it.
  const before = $derived(choice.path.slice(0, choice.askAt))
  const after = $derived(choice.path.slice(choice.askAt))
  const keys = $derived(keysText(choice.ask ? before : choice.path))
  /** The button to tap on the call screen. */
  const button = $derived(
    platform === 'ios' ? 'Dial' : platform === 'android' ? 'Yes' : 'Dial (iPhone) or Yes (Android)',
  )
  /** The login as the call screen shows it, with the password characters hidden. */
  const loginShown = $derived(ready && login ? `••••${login.employee}` : '')
  const android = $derived(platform === 'android')

  // A choice that asks for a value (the fleet type): the FA chooses it first, then the steps show.
  let answer = $state<AskOption | null>(null)
  const asking = $derived(choice.ask !== null && answer === null)
  const what = $derived(choice.ask?.title.toLowerCase() ?? '')
</script>

{#snippet screen(digits: string)}
  <!-- A sketch of what the phone shows; the words above say the same. -->
  {#if android}
    <span class="shot android" aria-hidden="true">
      <span class="q">Send the following tones?</span>
      <span class="digits">{digits}</span>
      <span class="answers"><span>No</span><span class="yes">Yes</span></span>
    </span>
  {:else}
    <span class="shot ios" aria-hidden="true">
      <span class="calling">{phone}</span>
      <span class="dial-button">Dial</span>
      <span class="digits">{digits}</span>
    </span>
  {/if}
{/snippet}

<Popup
  label={asking
    ? `Choose the ${what} for ${choice.name}`
    : choice.path
      ? `How to quick dial ${choice.name}`
      : `How to ${choice.name}`}
  kicker="CS Quick Dial"
  title={choice.name}
  {onClose}
>
  {#if asking && choice.ask}
    <p class="lead">CS asks for your {what} before the menu. Choose it:</p>
    <ul class="options">
      {#each choice.ask.options as o (o.name)}
        <li>
          <button type="button" class="option" onclick={() => (answer = o)}>
            <span class="option-name">{o.name}</span>
            <span class="option-keys">{o.keys}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <ol class="steps">
      <li>
        <span class="n" aria-hidden="true">1</span>
        <span class="step">
          <span class="say">
            Tap <strong>Dial</strong> below. Your phone calls <span class="nowrap">{phone}</span>.
          </span>
        </span>
      </li>
      <li>
        <span class="n" aria-hidden="true">2</span>
        <span class="step">
          <span class="say">
            When you hear <q>Welcome to American Airlines…</q>,
            {#if ready}
              tap <strong>{button}</strong>{android
                ? ' when your phone asks to send the tones'
                : ''}. This sends your password and employee number.
            {:else}
              enter the first 4 characters of your DECS password, then your employee number.
            {/if}
          </span>
          {#if ready}{@render screen(loginShown)}{/if}
        </span>
      </li>
      {#if choice.path}
        <li>
          <span class="n" aria-hidden="true">3</span>
          <span class="step">
            <span class="say">
              When you hear <q>Press pound for…</q>,
              {#if ready}
                tap <strong>{button}</strong> again. This sends <span class="nowrap">{keys}</span>.
              {:else}
                press <strong class="nowrap">{keys}</strong>.
              {/if}
            </span>
            {#if ready}{@render screen(choice.ask ? before : choice.path)}{/if}
          </span>
        </li>
      {/if}
      {#if answer}
        <li>
          <span class="n" aria-hidden="true">4</span>
          <span class="step">
            <span class="say">
              {#if choice.ask?.prompt}
                When you hear <q>{choice.ask.prompt}</q> ({answer.name}),
              {:else}
                When CS asks for the {what} ({answer.name}),
              {/if}
              {#if ready}
                tap <strong>{button}</strong> again. This sends
                <span class="nowrap">{keysText(answer.keys)}</span>.
              {:else}
                press <strong class="nowrap">{keysText(answer.keys)}</strong>.
              {/if}
              <button type="button" class="change" onclick={() => (answer = null)}>Change</button>
            </span>
            {#if ready}{@render screen(answer.keys)}{/if}
          </span>
        </li>
        {#if after}
          <li>
            <span class="n" aria-hidden="true">5</span>
            <span class="step">
              <span class="say">
                When you hear the next menu,
                {#if ready}
                  tap <strong>{button}</strong> again. This sends
                  <span class="nowrap">{keysText(after)}</span>.
                {:else}
                  press <strong class="nowrap">{keysText(after)}</strong>.
                {/if}
              </span>
              {#if ready}{@render screen(after)}{/if}
            </span>
          </li>
        {/if}
      {/if}
    </ol>
    {#if !ready}
      <p class="hint">
        <a href="#/settings/cs-dial">Add your login in Settings</a> and the phone enters it{choice.path
          ? ' and the keys'
          : ''} for you.
      </p>
    {/if}
  {/if}

  {#snippet actions(close)}
    <div class={['buttons', { single: asking }]}>
      <button type="button" class="cancel" onclick={close}>Cancel</button>
      {#if !asking}
        <a
          class="dial"
          href={dialHref(dial, choice.path, login, answer?.keys, choice.askAt)}
          onclick={() => window.setTimeout(close, 500)}
        >
          <Glyph name="phone" size={18} /> Dial
        </a>
      {/if}
    </div>
  {/snippet}
</Popup>

<style>
  .steps {
    display: grid;
    gap: var(--space-4);
    margin: var(--space-2) 0 0;
    padding: 0;
    list-style: none;
  }

  .steps li {
    display: flex;
    gap: var(--space-3);
    align-items: flex-start;
  }

  /* The order matters on the call, so the steps have numbers. */
  .n {
    flex: none;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--field);
    color: var(--tint);
    font-size: var(--fs-subhead);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .step {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: var(--space-2);
    font-size: var(--fs-body);
    line-height: 1.4;
  }

  .step strong {
    font-weight: 600;
  }

  q {
    font-style: italic;
  }

  .nowrap {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .lead {
    margin: var(--space-2) 0 0;
    font-size: var(--fs-body);
    line-height: 1.4;
    color: var(--ink-2);
  }

  /* The options: one row each, as in an iOS list. */
  .options {
    list-style: none;
    margin: var(--space-3) 0 0;
    padding: 0;
    border-radius: var(--radius-group);
    background: var(--field);
    overflow: hidden;
  }

  .options li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .option {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 48px;
    padding: 0 var(--space-3) 0 var(--space-4);
    border: 0;
    background: none;
    color: var(--ink-2);
    font: inherit;
    text-align: left;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .option:active {
    background: color-mix(in srgb, var(--ink) 8%, transparent);
  }

  .option:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .option-name {
    flex: 1;
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink);
  }

  .option-keys {
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .change {
    margin-left: var(--space-1);
    padding: 0;
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .hint {
    margin: 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .hint a {
    color: var(--tint);
    font-weight: 600;
  }

  /* Small sketches of the call screen. */
  .shot {
    justify-self: start;
    display: grid;
    gap: 4px;
    min-width: 180px;
    font-variant-numeric: tabular-nums;
  }

  .shot.ios {
    justify-items: center;
    padding: 10px 18px 12px;
    border-radius: 16px;
    background: linear-gradient(180deg, #3a3f47, #1d2026);
    color: #fff;
  }

  .calling {
    font-size: var(--fs-caption);
    color: rgb(255 255 255 / 0.7);
  }

  .dial-button {
    padding: 4px 18px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.18);
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .shot .digits {
    font-size: var(--fs-subhead);
    letter-spacing: 0.04em;
  }

  .shot.android {
    padding: 12px 14px 8px;
    border-radius: 14px;
    background: var(--field);
    color: var(--ink);
  }

  .q {
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .shot.android .digits {
    color: var(--ink-2);
  }

  .answers {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-4);
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--tint);
  }

  .yes {
    padding: 0 4px;
    border-radius: 6px;
    outline: 2px solid var(--tint);
    outline-offset: 2px;
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1.4fr;
  }

  /* While the FA chooses an option, only Cancel shows. */
  .buttons.single {
    grid-template-columns: 1fr;
    gap: var(--space-3);
  }

  .cancel,
  .dial {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 50px;
    border: none;
    border-radius: var(--radius-field);
    font: inherit;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .cancel {
    background: var(--field);
    color: var(--tint);
  }

  .dial {
    background: var(--button-fill);
    color: #fff;
  }

  .cancel:active,
  .dial:active {
    transform: scale(0.97);
  }

  .cancel:focus-visible,
  .dial:focus-visible {
    outline: 3px solid var(--focus, var(--tint));
    outline-offset: 2px;
  }
</style>
