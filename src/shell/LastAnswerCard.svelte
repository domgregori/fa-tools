<script lang="ts">
  import { findApp, iconStyle } from '../apps/registry'
  import type { LastAnswer } from '../lib/storage'
  import Glyph from './Glyph.svelte'

  let { answer, onHide }: { answer: LastAnswer; onHide: () => void } = $props()

  // Swipe left or right to hide. Vertical drags stay page scrolls (touch-action: pan-y).
  const SLOP = 8 // px before a drag picks a direction
  const FLICK = 0.5 // px per ms: a quick flick hides even a short drag
  let dx = $state(0)
  let dragging = $state(false)
  let leaving = $state(false)
  let start = { x: 0, y: 0, t: 0, dir: '' as '' | 'x' | 'y' }
  let width = $state(1)
  let swallowClick = false
  /** Past this point, letting go hides the card (same rule as in up()). */
  const armed = $derived(Math.abs(dx) > width / 3)
  const reduceMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  function down(e: PointerEvent) {
    if (leaving || (e.pointerType === 'mouse' && e.button !== 0)) return
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp, dir: '' }
    width = (e.currentTarget as HTMLElement).offsetWidth || 1
    swallowClick = false
  }

  function move(e: PointerEvent) {
    if (!start.t || leaving) return
    const mx = e.clientX - start.x
    const my = e.clientY - start.y
    if (!start.dir) {
      if (Math.abs(mx) < SLOP && Math.abs(my) < SLOP) return
      start.dir = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'
      if (start.dir === 'x') {
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        dragging = true
      }
    }
    if (start.dir === 'x') dx = mx
  }

  function up(e: PointerEvent) {
    if (!start.t) return
    const wasDrag = start.dir === 'x'
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - start.t)
    start.t = 0
    dragging = false
    if (!wasDrag) return
    swallowClick = true
    if (Math.abs(dx) > width / 3 || (speed > FLICK && Math.abs(dx) > 24)) hide(Math.sign(dx) || 1)
    else dx = 0
  }

  function cancel() {
    start.t = 0
    dragging = false
    if (!leaving) dx = 0
  }

  function hide(dir = 1) {
    leaving = true
    dx = reduceMotion ? 0 : dir * width * 1.1
    setTimeout(onHide, reduceMotion ? 150 : 220)
  }

  const app = $derived(findApp(answer.appId))
  const items = $derived(answer.items ?? [])
  const stateText = $derived(
    answer.state === 'legal' ? 'Legal' : answer.state === 'illegal' ? 'Illegal' : '',
  )
</script>

{#if app}
  <div class={['slot', { leaving, fade: reduceMotion }]}>
    <!-- Shows behind the card while it is dragged: what letting go will do. -->
    <div
      class={['under', { armed, left: dx < 0 }]}
      style:--reveal={Math.min(1, Math.max(0, (Math.abs(dx) - 40) / 60))}
      aria-hidden="true"
    >
      <span class="cue"><Glyph name="eyeOff" size={20} /> Hide</span>
    </div>
    <!-- The gesture wraps the link; the Hide button is the keyboard and screen-reader path. -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class={['swipe', { dragging }]}
      style:--dx="{dx}px"
      onpointerdown={down}
      onpointermove={move}
      onpointerup={up}
      onpointercancel={cancel}
    >
      <a
        class="card"
        href={`#/${app.id}`}
        draggable="false"
        onclick={(e) => {
          if (swallowClick) {
            e.preventDefault()
            swallowClick = false
          }
        }}
      >
        <span class="head">
          <span class="mini" style={iconStyle(app.color)}>
            <Glyph name={app.glyph} size={14} />
          </span>
          <span class="name">{app.name}</span>
        </span>
        <span class={['body', { compact: items.length > 0 }]}>
          <span class="line">
            <span class="label">{answer.label}</span>
            <span class="value">{answer.value}</span>
          </span>
          {#if stateText}<span class="chip {answer.state}">{stateText}</span>{/if}
        </span>
        {#if items.length > 0}
          <span class="items" style:--count={items.length}>
            {#each items as item (item.label)}
              <span class="item">
                <span class="item-label">{item.label}</span>
                <span class="item-value">{item.value}</span>
                {#if item.detail}<span class="item-detail">{item.detail}</span>{/if}
              </span>
            {/each}
          </span>
        {/if}
        <span class="note">{answer.note}</span>
      </a>
      <button class="hide" type="button" onclick={() => hide()}>
        Hide<span class="visually-hidden"> {app.name} answer</span>
      </button>
    </div>
  </div>
{/if}

<style>
  .slot {
    position: relative;
    transition: opacity 220ms var(--ease-out);
  }

  .slot.leaving {
    opacity: 0;
  }

  /* Reduce Motion: no slide, only a short fade. */
  .slot.fade.leaving {
    transition-duration: 150ms;
    transition-timing-function: linear;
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

  /* Far enough: letting go hides the card. */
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

  .swipe {
    position: relative;
    touch-action: pan-y;
    transform: translateX(var(--dx));
    transition: transform 220ms var(--ease-out);
  }

  .swipe.dragging {
    transition: none;
  }

  /* Keyboard and screen-reader path: shows only when it has focus. */
  .hide {
    position: absolute;
    top: var(--space-2);
    right: var(--space-2);
    min-height: 44px;
    padding: 0 var(--space-4);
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

  .hide:focus-visible {
    opacity: 1;
    pointer-events: auto;
  }

  .card {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4) var(--space-4) 14px;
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

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
  }

  .mini {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(180deg, var(--c1), var(--c2));
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.4);
  }

  .body {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
  }

  .line {
    display: flex;
    flex-direction: column;
  }

  .label {
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .value {
    font-size: var(--fs-answer);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
  }

  .chip {
    flex: none;
    margin-bottom: 6px;
    padding: 5px 10px;
    border-radius: 999px;
    font-size: var(--fs-footnote);
    font-weight: 700;
  }

  .chip.legal {
    color: var(--legal);
    background: var(--legal-bg);
  }

  .chip.illegal {
    color: var(--illegal);
    background: var(--illegal-bg);
  }

  /* With small cards inside, the label and value sit on one line at a smaller size. */
  .body.compact .line {
    flex-direction: row;
    align-items: baseline;
    gap: var(--space-2);
  }

  .body.compact .value {
    font-size: var(--fs-title);
    letter-spacing: 0;
  }

  .items {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: var(--space-2);
  }

  .item {
    display: grid;
    gap: 1px;
    padding: var(--space-2) var(--space-2) 7px;
    border-radius: 12px;
    background: var(--field);
    font-variant-numeric: tabular-nums;
    min-width: 0;
  }

  .item-label {
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
  }

  .item-value {
    font-size: var(--fs-subhead);
    font-weight: 700;
  }

  .item-detail {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .note {
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }
</style>
