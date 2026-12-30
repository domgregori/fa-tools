<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { pinLabel, pinText, readPins, unpin, writePins } from '../../lib/pins'
  import { readBookmarks, removeBookmark, writeBookmarks } from '../../lib/bookmarks'

  // The contract bookmarks, newest first. A pin in the reader adds a place here and to Apps.
  // Swipe a bookmark sideways to remove it: it is unpinned from Apps too. Keyboard and screen
  // readers: the Remove button shows when it has focus.
  let bookmarks = $state(readBookmarks())
  const shown = $derived([...bookmarks].reverse())
  let status = $state('')

  const SLOP = 8 // px before a move picks a direction
  const FLICK = 0.5 // px per ms: a quick flick removes even after a short swipe
  const reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  let swipeAddr = $state('')
  let swipeX = $state(0)
  let width = $state(1)
  let leaving = $state('')
  const armed = $derived(Math.abs(swipeX) > width / 3)

  let g = { mode: '' as '' | 'wait' | 'swipe' | 'scroll', addr: '', id: 0, x: 0, y: 0, t: 0 }
  let swallowClick = false

  function down(e: PointerEvent, addr: string) {
    if (g.mode || leaving || (e.pointerType === 'mouse' && e.button !== 0)) return
    const el = e.currentTarget as HTMLElement
    g = { mode: 'wait', addr, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }
    width = el.offsetWidth || 1
    swallowClick = false
  }

  function move(e: PointerEvent) {
    if (!g.mode || e.pointerId !== g.id || g.mode === 'scroll') return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (g.mode === 'wait') {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
      if (Math.abs(dy) >= Math.abs(dx)) return void (g.mode = 'scroll')
      g.mode = 'swipe'
      swipeAddr = g.addr
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    swipeX = dx
  }

  function up(e: PointerEvent) {
    if (!g.mode || e.pointerId !== g.id) return
    const mode = g.mode
    g.mode = ''
    if (mode !== 'swipe') return
    swallowClick = true
    const speed = Math.abs(swipeX) / Math.max(1, e.timeStamp - g.t)
    if (Math.abs(swipeX) > width / 3 || (speed > FLICK && Math.abs(swipeX) > 24))
      remove(g.addr, Math.sign(swipeX) || 1)
    else reset()
  }

  function cancel(e: PointerEvent) {
    if (e.pointerId !== g.id) return
    g.mode = ''
    reset()
  }

  function reset() {
    swipeX = 0
    swipeAddr = ''
  }

  function remove(addr: string, dir = 1) {
    if (leaving) return
    leaving = addr
    swipeAddr = addr
    swipeX = reduceMotion ? 0 : dir * width * 1.1
    window.setTimeout(
      () => {
        bookmarks = removeBookmark(readBookmarks(), addr)
        writeBookmarks(bookmarks)
        writePins(unpin(readPins(), addr))
        status = `${pinLabel(addr)} removed from Bookmarks and Apps`
        leaving = ''
        reset()
      },
      reduceMotion ? 150 : 220,
    )
  }

  // A finger that swipes a bookmark must not scroll the page. This needs a listener that is not
  // passive, so it cannot be an attribute.
  let list = $state<HTMLElement>()
  $effect(() => {
    const el = list
    if (!el) return
    const onTouchMove = (e: TouchEvent) => {
      if (g.mode === 'swipe') e.preventDefault()
    }
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  })
</script>

<div class="bookmarks">
  <a class="all" href="#/cba"><Glyph name="chevronLeft" size={18} /> All sections</a>
  <h2 class="title" id="bm-title">Bookmarks</h2>

  {#if shown.length === 0}
    <p class="empty">
      No bookmarks yet. In a section, tap the pin by the place to add it here and to Apps.
    </p>
  {:else}
    <p class="hint" aria-hidden="true">Swipe to remove</p>
    <ul bind:this={list} aria-labelledby="bm-title">
      {#each shown as b (b.addr)}
        <li class={['slot', { leaving: leaving === b.addr, fade: reduceMotion }]}>
          {#if swipeAddr === b.addr}
            <div
              class={['under', { armed, left: swipeX < 0 }]}
              style:--reveal={Math.min(1, Math.max(0, (Math.abs(swipeX) - 40) / 60))}
              aria-hidden="true"
            >
              <span class="cue"><Glyph name="bookmark" size={20} /> Remove</span>
            </div>
          {/if}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class={['swipe', { swiping: swipeAddr === b.addr && !leaving }]}
            style:--dx="{swipeAddr === b.addr ? swipeX : 0}px"
            onpointerdown={(e) => down(e, b.addr)}
            onpointermove={move}
            onpointerup={up}
            onpointercancel={cancel}
            onclickcapture={(e) => {
              if (swallowClick) {
                e.preventDefault()
                e.stopPropagation()
                swallowClick = false
              }
            }}
          >
            <a class="card" href="#/cba/{b.addr}" draggable="false">
              <span class="place">
                <span class="addr">{pinLabel(b.addr)}</span>
                <span class="name">{b.title}</span>
              </span>
              {#if b.text}<span class="text">{pinText(b.text)}</span>{/if}
            </a>
          </div>
          <button type="button" class="key" onclick={() => remove(b.addr)}>
            Remove<span class="visually-hidden"> {pinLabel(b.addr)}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
  <p class="visually-hidden" role="status">{status}</p>
</div>

<style>
  .bookmarks {
    display: grid;
    gap: var(--space-3);
  }

  .all {
    display: inline-flex;
    align-items: center;
    justify-self: start;
    gap: 2px;
    min-height: 44px;
    margin-left: -4px;
    color: var(--tint);
    text-decoration: none;
  }

  .title {
    margin: 0;
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
  }

  .empty {
    margin: var(--space-4) 0;
    font-size: var(--fs-subhead);
    line-height: 1.45;
    color: var(--ink-2);
  }

  .hint {
    margin: 0;
    font-size: var(--fs-caption);
    color: var(--ink-2);
    text-align: right;
  }

  ul {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .slot {
    position: relative;
    transition: opacity 220ms var(--ease-out);
  }

  .slot.leaving.fade {
    opacity: 0;
  }

  .under {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    padding: 0 var(--space-5);
    border-radius: var(--radius-card);
    background: var(--field);
    color: var(--ink-2);
    opacity: var(--reveal);
    transition: background-color 150ms var(--ease-out);
  }

  .under.left {
    justify-content: flex-end;
  }

  /* Far enough: letting go removes the bookmark. */
  .under.armed {
    background: var(--ink-2);
    color: var(--card);
  }

  .cue {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--fs-subhead);
    font-weight: 600;
    transition: transform 150ms var(--ease-out);
  }

  .armed .cue {
    transform: scale(1.08);
  }

  /* Vertical moves scroll the page; a sideways move swipes the bookmark. */
  .swipe {
    position: relative;
    border-radius: var(--radius-card);
    touch-action: pan-y;
    transform: translateX(var(--dx));
    transition: transform 220ms var(--ease-out);
  }

  .swipe.swiping {
    transition: none;
  }

  .card {
    display: grid;
    gap: 6px;
    padding: 14px var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
    color: var(--ink);
    text-decoration: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .card:active {
    transform: scale(0.985);
  }

  .swipe.swiping .card:active {
    transform: none;
  }

  .place {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px var(--space-2);
  }

  .addr {
    font-weight: 700;
    color: var(--tint);
    font-variant-numeric: tabular-nums;
  }

  .name {
    font-weight: 600;
  }

  .text {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .card:focus-visible,
  .key:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  /* Over the card's corner, shown only when it has focus (keyboard and screen readers). */
  .key {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    min-width: 44px;
    min-height: 44px;
    padding: 0 var(--space-3);
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    opacity: 0;
    pointer-events: none;
  }

  .key:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .swipe,
    .card,
    .cue {
      transition: none;
    }
  }
</style>
