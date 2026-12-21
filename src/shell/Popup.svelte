<script lang="ts">
  import type { Snippet } from 'svelte'

  // A centered popup on the native <dialog>: it traps focus, closes on Escape and
  // keeps the page under it inert. onClose runs once, however it closes.
  let {
    label,
    kicker,
    title,
    action = 'Continue',
    onClose,
    children,
    actions,
  }: {
    /** Accessible name of the dialog. */
    label: string
    /** Small tint line above the title, for example "What's New". */
    kicker?: string
    title: string
    /** Text of the button that closes the popup. */
    action?: string
    onClose: () => void
    children: Snippet
    /** Buttons in place of the one close button; they get a function that closes the popup. */
    actions?: Snippet<[() => void]>
  } = $props()

  let dialog: HTMLDialogElement | undefined = $state()

  $effect(() => {
    if (!dialog) return
    dialog.showModal()
    // Start focus on the popup, not on its first button, so no focus ring shows before a tap.
    dialog.focus()
  })
</script>

<dialog bind:this={dialog} aria-label={label} tabindex="-1" onclose={onClose}>
  <div class="body">
    {#if kicker}<p class="kicker">{kicker}</p>{/if}
    <h2>{title}</h2>
    {@render children()}
  </div>
  {#if actions}
    <div class="actions">{@render actions(() => dialog?.close())}</div>
  {:else}
    <form method="dialog" class="actions">
      <button class="close">{action}</button>
    </form>
  {/if}
</dialog>

<style>
  dialog {
    width: min(100% - 2 * var(--space-4), 420px);
    max-height: min(100dvh - 2 * var(--space-6), 640px);
    margin: auto;
    padding: 0;
    border: none;
    border-radius: var(--radius-card);
    background: var(--card);
    color: var(--ink);
    box-shadow: 0 24px 60px rgb(0 0 0 / 0.3);
    overflow: hidden;
    display: grid;
    grid-template-rows: 1fr auto;
  }

  dialog:focus {
    outline: none;
  }

  dialog:not([open]) {
    display: none;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }

  dialog[open] {
    animation: pop var(--dur-sheet, 280ms) var(--ease-out);
  }

  dialog[open]::backdrop {
    animation: fade var(--dur-sheet, 280ms) var(--ease-out);
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.97);
    }
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog[open] {
      animation: fade 160ms linear;
    }
  }

  .body {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-5) var(--space-4);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .kicker {
    margin: 0;
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--tint);
  }

  h2 {
    margin: 0;
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
    text-wrap: balance;
  }

  .actions {
    margin: 0;
    padding: var(--space-3) var(--space-5) var(--space-5);
    border-top: 1px solid var(--separator);
  }

  .close {
    width: 100%;
    min-height: 50px;
    border: none;
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .close:active {
    transform: scale(0.97);
  }

  .close:focus-visible {
    outline: 3px solid var(--focus, var(--tint));
    outline-offset: 2px;
  }
</style>
