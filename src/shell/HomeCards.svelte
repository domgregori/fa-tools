<script lang="ts">
  import { tick } from 'svelte'
  import { flip } from 'svelte/animate'
  import { findApp } from '../apps/registry'
  import { moveKey, orderCards, readCardOrder, writeCardOrder } from '../lib/cards'
  import { pinLabel, readPins, unpin, writePins, type CbaPin } from '../lib/pins'
  import { keepBookmarks } from '../lib/bookmarks'
  import type { LastAnswer } from '../lib/storage'
  import Glyph from './Glyph.svelte'
  import LastAnswerCard from './LastAnswerCard.svelte'
  import PinCard from './PinCard.svelte'

  // The cards on Apps: each tool's last answer and the pinned contract places, in one list.
  // Touch: hold a card, then drag it up or down to move it. Swipe it sideways to remove it
  // (hide an answer, unpin a place). Mouse: drag up or down, or sideways. Keyboard and screen
  // readers: the Move and Hide/Unpin buttons show when they have focus.
  let {
    answers,
    onHideAnswer,
  }: {
    /** Answer cards to show, newest first. */
    answers: LastAnswer[]
    onHideAnswer: (appId: string) => void
  } = $props()

  type Item =
    | { key: string; kind: 'answer'; name: string; at: string; answer: LastAnswer }
    | { key: string; kind: 'pin'; name: string; at: string; pin: CbaPin }

  let pins = $state(readPins())
  let order = $state(readCardOrder())
  let status = $state('')

  const items = $derived.by((): Item[] => {
    const list: Item[] = []
    for (const a of answers) {
      const app = findApp(a.appId)
      if (app)
        list.push({
          key: `answer:${a.appId}`,
          kind: 'answer',
          at: a.at,
          name: `${app.name} answer`,
          answer: a,
        })
    }
    if (findApp('cba')) {
      for (const p of pins) {
        list.push({
          key: `pin:${p.addr}`,
          kind: 'pin',
          at: p.at ?? '',
          name: pinLabel(p.addr),
          pin: p,
        })
      }
    }
    // Newest first, so new cards (not in the saved order yet) go on top in that order.
    return list.sort((x, y) => y.at.localeCompare(x.at))
  })
  const shown = $derived(
    orderCards(
      items.map((it) => it.key),
      order,
    ).map((k) => items.find((it) => it.key === k)!),
  )

  const HOLD = 350 // ms a finger rests on a card before the card can be dragged
  const SLOP = 8 // px before a move picks a direction
  const FLICK = 0.5 // px per ms: a quick flick removes even after a short swipe
  const reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  let list = $state<HTMLElement>()
  let dragKey = $state('') // the card that follows the finger
  let dragY = $state(0) // its offset from its place in the list
  let swipeKey = $state('')
  let swipeX = $state(0)
  let swipeWidth = $state(1)
  let leavingKey = $state('')
  /** Past this point, letting go removes the card (same rule as in up()). */
  const armed = $derived(Math.abs(swipeX) > swipeWidth / 3)

  type Mode = '' | 'wait' | 'drag' | 'swipe' | 'scroll'
  let g = {
    mode: '' as Mode,
    key: '',
    pointerId: 0,
    x: 0,
    y: 0,
    t: 0,
    lastY: 0,
    grab: 0,
    timer: 0,
    el: null as HTMLElement | null, // the list item: it moves in the list
    handle: null as HTMLElement | null, // the card: it has the pointer handlers
  }
  let swallowClick = false

  const keysNow = () => shown.map((it) => it.key)
  const removeWord = (item: Item) => (item.kind === 'pin' ? 'Unpin' : 'Hide')

  function saveOrder(next: string[]) {
    order = next
    writeCardOrder(next)
  }

  function placeText(key: string): string {
    const keys = keysNow()
    const item = shown.find((it) => it.key === key)
    return `${item?.name ?? 'Card'} moved to place ${keys.indexOf(key) + 1} of ${keys.length}`
  }

  /** The pointer's y inside the list, which is the offset parent of the cards. */
  const listY = (clientY: number) => clientY - (list?.getBoundingClientRect().top ?? 0)

  function down(e: PointerEvent, item: Item) {
    if (g.mode || leavingKey || (e.pointerType === 'mouse' && e.button !== 0)) return
    const handle = e.currentTarget as HTMLElement
    const el = handle.closest('li')
    if (!el) return
    g = {
      ...g,
      mode: 'wait',
      key: item.key,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      lastY: e.clientY,
      el,
      handle,
    }
    swipeWidth = el.offsetWidth || 1
    swallowClick = false
    if (e.pointerType !== 'mouse') g.timer = window.setTimeout(startDrag, HOLD)
  }

  function startDrag() {
    if (g.mode !== 'wait' || !g.el) return
    g.mode = 'drag'
    g.grab = listY(g.y) - g.el.offsetTop
    dragKey = g.key
    dragY = 0
    try {
      g.handle?.setPointerCapture(g.pointerId)
    } catch {
      // The pointer is gone; up() or cancel() ends the drag.
    }
    navigator.vibrate?.(10)
  }

  function move(e: PointerEvent) {
    if (!g.mode || e.pointerId !== g.pointerId) return
    const mx = e.clientX - g.x
    const my = e.clientY - g.y
    g.lastY = e.clientY
    if (g.mode === 'wait') {
      if (Math.abs(mx) < SLOP && Math.abs(my) < SLOP) return
      clearTimeout(g.timer)
      if (Math.abs(mx) > Math.abs(my)) {
        g.mode = 'swipe'
        swipeKey = g.key
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      } else if (e.pointerType === 'mouse') {
        startDrag()
      } else {
        // A finger that moves at once scrolls the page.
        g.mode = 'scroll'
        return
      }
    }
    if (g.mode === 'swipe') swipeX = mx
    if (g.mode === 'drag') void dragTo(e.clientY)
  }

  /** Puts the card under the pointer, and moves it one place when it passes a neighbor. */
  async function dragTo(clientY: number) {
    const el = g.el
    if (!el || !list) return
    const top = listY(clientY) - g.grab
    dragY = top - el.offsetTop
    const keys = keysNow()
    const i = keys.indexOf(g.key)
    const prev = list.children[i - 1] as HTMLElement | undefined
    const next = list.children[i + 1] as HTMLElement | undefined
    // The card moves when its top edge passes the middle of the card above it, or its bottom
    // edge the middle of the card below it, so cards of each height move the same way.
    let step: -1 | 1 | 0 = 0
    if (prev && top < prev.offsetTop + prev.offsetHeight / 2) step = -1
    else if (next && top + el.offsetHeight > next.offsetTop + next.offsetHeight / 2) step = 1
    if (!step) return
    order = moveKey(keys, g.key, step)
    await tick()
    if (g.mode === 'drag') void dragTo(g.lastY)
  }

  function up(e: PointerEvent) {
    if (!g.mode || e.pointerId !== g.pointerId) return
    clearTimeout(g.timer)
    const mode = g.mode
    g.mode = ''
    if (mode === 'drag') {
      swallowClick = true
      dropCard()
    } else if (mode === 'swipe') {
      swallowClick = true
      const speed = Math.abs(swipeX) / Math.max(1, e.timeStamp - g.t)
      if (Math.abs(swipeX) > swipeWidth / 3 || (speed > FLICK && Math.abs(swipeX) > 24)) {
        remove(g.key, Math.sign(swipeX) || 1)
      } else resetSwipe()
    }
  }

  function cancel(e: PointerEvent) {
    if (e.pointerId !== g.pointerId) return
    clearTimeout(g.timer)
    const mode = g.mode
    g.mode = ''
    if (mode === 'drag') dropCard()
    else if (mode === 'swipe') resetSwipe()
  }

  function dropCard() {
    const key = dragKey
    dragKey = ''
    dragY = 0
    saveOrder(keysNow())
    status = placeText(key)
  }

  function resetSwipe() {
    swipeX = 0
    swipeKey = ''
  }

  function remove(key: string, dir = 1) {
    const item = shown.find((it) => it.key === key)
    if (!item || leavingKey) return
    leavingKey = key
    swipeKey = key
    swipeX = reduceMotion ? 0 : dir * swipeWidth * 1.1
    window.setTimeout(
      () => {
        if (item.kind === 'pin') {
          // The place stays a bookmark (src/lib/bookmarks.ts).
          keepBookmarks()
          pins = unpin(readPins(), item.pin.addr)
          writePins(pins)
          status = `${item.name} unpinned`
        } else {
          onHideAnswer(item.answer.appId)
          status = `${item.name} hidden`
        }
        leavingKey = ''
        resetSwipe()
      },
      reduceMotion ? 150 : 220,
    )
  }

  function moveByKey(key: string, step: -1 | 1) {
    saveOrder(moveKey(keysNow(), key, step))
    status = placeText(key)
    // The pressed button moves with its card. Keep the focus on it, or on its pair when the card
    // is now at the top or the bottom.
    void tick().then(() => {
      const mine = document.getElementById(`card-${step < 0 ? 'up' : 'down'}-${key}`)
      const pair = document.getElementById(`card-${step < 0 ? 'down' : 'up'}-${key}`)
      ;(mine ?? pair)?.focus()
    })
  }

  // After a hold, a finger that moves would scroll the page. Stop that while a card is dragged
  // (or swiped). This needs a listener that is not passive, so it cannot be an attribute.
  $effect(() => {
    const el = list
    if (!el) return
    const onTouchMove = (e: TouchEvent) => {
      if (g.mode === 'drag' || g.mode === 'swipe') e.preventDefault()
    }
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', onTouchMove)
  })
</script>

{#if shown.length > 0}
  <section class="cards" aria-label="Cards">
    <p class="hint" aria-hidden="true">Hold to move · Swipe to remove</p>
    <ul bind:this={list}>
      {#each shown as item, i (item.key)}
        <li
          class={[
            'slot',
            {
              dragging: dragKey === item.key,
              leaving: leavingKey === item.key,
              fade: reduceMotion,
            },
          ]}
          style:--dy="{dragKey === item.key ? dragY : 0}px"
          animate:flip={{ duration: dragKey === item.key || reduceMotion ? 0 : 180 }}
        >
          <!-- Shows behind the card while it is swiped: what letting go will do. -->
          {#if swipeKey === item.key}
            <div
              class={['under', { armed, left: swipeX < 0 }]}
              style:--reveal={Math.min(1, Math.max(0, (Math.abs(swipeX) - 40) / 60))}
              aria-hidden="true"
            >
              <span class="cue">
                <Glyph name={item.kind === 'pin' ? 'pin' : 'eyeOff'} size={20} />
                {removeWord(item)}
              </span>
            </div>
          {/if}
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <div
            class={['swipe', { swiping: swipeKey === item.key && !leavingKey }]}
            style:--dx="{swipeKey === item.key ? swipeX : 0}px"
            onpointerdown={(e) => down(e, item)}
            onpointermove={move}
            onpointerup={up}
            onpointercancel={cancel}
            oncontextmenu={(e) => e.preventDefault()}
            onclickcapture={(e) => {
              if (swallowClick) {
                e.preventDefault()
                e.stopPropagation()
                swallowClick = false
              }
            }}
          >
            {#if item.kind === 'pin'}
              <PinCard pin={item.pin} />
            {:else}
              <LastAnswerCard answer={item.answer} />
            {/if}
          </div>
          <!-- Keyboard and screen-reader path: the buttons show only when they have focus. -->
          <span class="keys">
            {#if i > 0}
              <button
                type="button"
                id="card-up-{item.key}"
                class="key"
                onclick={() => moveByKey(item.key, -1)}
              >
                <Glyph name="arrowUp" size={18} />
                <span class="visually-hidden">Move {item.name} up</span>
              </button>
            {/if}
            {#if i < shown.length - 1}
              <button
                type="button"
                id="card-down-{item.key}"
                class="key"
                onclick={() => moveByKey(item.key, 1)}
              >
                <Glyph name="arrowDown" size={18} />
                <span class="visually-hidden">Move {item.name} down</span>
              </button>
            {/if}
            <button type="button" class="key" onclick={() => remove(item.key)}>
              {removeWord(item)}<span class="visually-hidden"> {item.name}</span>
            </button>
          </span>
        </li>
      {/each}
    </ul>
    <p class="visually-hidden" role="status">{status}</p>
  </section>
{/if}

<style>
  .cards {
    margin-top: var(--space-4);
  }

  .hint {
    margin: 0 0 var(--space-2);
    padding-inline: var(--space-1);
    font-size: var(--fs-caption);
    color: var(--ink-2);
    text-align: right;
  }

  ul {
    position: relative; /* the offset parent of the cards, for the drag */
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: var(--space-3);
  }

  .slot {
    position: relative;
    border-radius: var(--radius-card);
    transform: translateY(var(--dy));
    transition:
      transform 220ms var(--ease-out),
      box-shadow var(--dur-state) var(--ease-out),
      opacity 220ms var(--ease-out);
  }

  /* Picked up: it floats over the others and follows the finger without delay. */
  .slot.dragging {
    z-index: 2;
    transform: translateY(var(--dy)) scale(1.02);
    box-shadow: 0 12px 32px rgb(0 0 0 / 0.22);
    transition: box-shadow var(--dur-state) var(--ease-out);
  }

  .slot.leaving {
    opacity: 0;
  }

  /* Reduce Motion: no slide, only a short fade. */
  .slot.fade.leaving {
    transition: opacity 150ms linear;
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
    transition:
      background-color 150ms var(--ease-out),
      color 150ms var(--ease-out);
  }

  /* The card moves left, so the cue shows on the right. */
  .under.left {
    justify-content: flex-end;
  }

  /* Far enough: letting go removes the card. */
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

  /* Vertical moves scroll the page until a hold picks the card up. */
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

  /* No press shrink while the card is carried or swiped. */
  .dragging .swipe :global(.card:active),
  .swipe.swiping :global(.card:active) {
    transform: none;
  }

  .swipe :global(.card:focus-visible),
  .key:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  /* Over the card's corner: it lets touches through to the card. Only a focused button takes
     the pointer. */
  .keys {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    display: flex;
    gap: var(--space-1);
    pointer-events: none;
  }

  .key {
    display: inline-grid;
    grid-auto-flow: column;
    place-items: center;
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
    .slot,
    .swipe,
    .cue {
      transition: none;
    }
  }
</style>
