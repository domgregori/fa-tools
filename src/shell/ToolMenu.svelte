<script lang="ts">
  import { iconStyle, type ToolApp } from '../apps/registry'
  import Glyph from './Glyph.svelte'

  // The menu of a tool icon, as on the phone's Home Screen: the page dims, the icon lifts in its
  // place, and the actions show next to it. A native modal <dialog>: it keeps focus, Escape closes
  // it, and a tap anywhere outside the menu closes it.
  let {
    app,
    from,
    favorite,
    onToggleFavorite,
    onShare,
    onClose,
  }: {
    app: ToolApp
    /** The place of the icon tile on the screen. */
    from: DOMRect
    favorite: boolean
    /** Leave out for a tool that cannot be a favorite (Share App, Donate). */
    onToggleFavorite?: () => void
    onShare: () => void
    onClose: () => void
  } = $props()

  /** px from the screen edge, and between the icon and the menu. */
  const EDGE = 16
  const GAP = 12

  let dialog = $state<HTMLDialogElement>()
  let menuHeight = $state(0)
  let menuWidth = $state(0)
  const openedAt = performance.now()

  // Under the icon when it fits, else above it; never past the edges of the screen.
  const below = $derived(from.bottom + GAP + menuHeight <= window.innerHeight - EDGE)
  const top = $derived(below ? from.bottom + GAP : Math.max(EDGE, from.top - GAP - menuHeight))
  const left = $derived(
    Math.min(
      Math.max(EDGE, from.left + from.width / 2 - menuWidth / 2),
      window.innerWidth - EDGE - menuWidth,
    ),
  )

  $effect(() => {
    if (!dialog) return
    dialog.showModal()
    window.getSelection()?.removeAllRanges()
    dialog.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true })
  })

  function close() {
    dialog?.close()
  }

  function act(run: () => void) {
    close()
    run()
  }

  /** A tap outside the menu. The finger that opened the menu can still lift, so wait a moment. */
  function outside(e: MouseEvent) {
    if (performance.now() - openedAt < 400) return
    if (!(e.target as HTMLElement).closest('.menu')) close()
  }

  /** Up and down arrows move between the actions. */
  function keys(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items = [...(dialog?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const next = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus()
    e.preventDefault()
  }
</script>

<dialog
  bind:this={dialog}
  aria-label="{app.name} options"
  onclose={onClose}
  onclick={outside}
  onkeydown={keys}
  onselectstart={(e) => e.preventDefault()}
  oncontextmenu={(e) => e.preventDefault()}
>
  <span
    class="lifted"
    style="{iconStyle(
      app.color,
    )};left:{from.left}px;top:{from.top}px;width:{from.width}px;height:{from.height}px"
    aria-hidden="true"
  >
    <Glyph name={app.glyph} size={Math.round(from.width * 0.52)} />
  </span>
  <div
    class={['menu', { above: !below }]}
    role="menu"
    aria-label={app.name}
    style="left:{left}px;top:{top}px"
    bind:clientHeight={menuHeight}
    bind:clientWidth={menuWidth}
  >
    <p class="name" aria-hidden="true">{app.name}</p>
    {#if onToggleFavorite}
      <button
        type="button"
        role="menuitem"
        class="item"
        onclick={() => act(() => onToggleFavorite?.())}
      >
        <span>{favorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
        <Glyph name="star" size={20} filled={favorite} />
      </button>
    {/if}
    <button type="button" role="menuitem" class="item" onclick={() => act(onShare)}>
      <span>Share Tool</span>
      <Glyph name="share" size={20} />
    </button>
  </div>
</dialog>

<style>
  /* The whole screen: the backdrop dims and blurs the page, the icon and menu sit on top. */
  dialog {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: hidden;
    color: var(--ink);
    /* The finger that opened the menu is still down: Android would go on to select the text
       under it (the tool name), so nothing in the menu can be selected. */
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }

  dialog:focus {
    outline: none;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 0.3);
    backdrop-filter: blur(14px) saturate(1.2);
    -webkit-backdrop-filter: blur(14px) saturate(1.2);
  }

  dialog[open]::backdrop {
    animation: fade var(--dur-sheet, 280ms) var(--ease-out);
  }

  /* The icon, lifted a little above the dimmed page. */
  .lifted {
    position: absolute;
    display: grid;
    place-items: center;
    border-radius: calc(var(--radius-icon) * var(--text-scale));
    color: #fff;
    background: linear-gradient(180deg, var(--c1), var(--c2));
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.45),
      0 12px 28px rgb(0 0 0 / 0.35);
    transform: scale(1.08);
    animation: lift var(--dur-sheet, 280ms) var(--ease-out);
  }

  .lifted :global(svg) {
    filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.18));
  }

  .menu {
    position: absolute;
    width: min(250px, 100vw - 32px);
    border-radius: 14px;
    background: color-mix(in srgb, var(--card) 92%, transparent);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
    box-shadow: 0 16px 40px rgb(0 0 0 / 0.28);
    overflow: hidden;
    transform-origin: top center;
    animation: open var(--dur-sheet, 280ms) var(--ease-out);
  }

  .menu.above {
    transform-origin: bottom center;
  }

  .name {
    margin: 0;
    padding: 10px var(--space-4) 8px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    box-shadow: 0 0.5px 0 var(--separator);
  }

  .item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    width: 100%;
    min-height: 48px;
    padding: 0 var(--space-4);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-body);
    text-align: left;
    cursor: pointer;
  }

  .item + .item {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .item :global(svg) {
    flex: none;
    color: var(--ink-2);
  }

  .item:active {
    background: var(--field);
  }

  .item:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  @keyframes lift {
    from {
      transform: scale(1);
      box-shadow: 0 4px 10px rgb(0 0 0 / 0.18);
    }
  }

  @keyframes open {
    from {
      opacity: 0;
      transform: scale(0.85);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    dialog[open]::backdrop,
    .lifted,
    .menu {
      animation: fade 160ms linear;
    }
  }
</style>
