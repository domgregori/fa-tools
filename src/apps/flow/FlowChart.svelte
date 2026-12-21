<script lang="ts">
  import { tick } from 'svelte'
  import { expoOut } from 'svelte/easing'
  import type { TransitionConfig } from 'svelte/transition'
  import chartText from '../../../content/flows/demo.mmd?raw'
  import { isEnd, parseFlowchart, type Flowchart } from '../../lib/flowchart'
  import Glyph from '../../shell/Glyph.svelte'

  /** One answered step: the node, the choice made there, and where it went. */
  interface Step {
    id: string
    choice: string
    to: string
  }

  const parsed = parseFlowchart(chartText)
  const chart: Flowchart | null = parsed.ok ? parsed.chart : null

  let path = $state<Step[]>([])
  let card = $state<HTMLElement>()

  const current = $derived(chart ? (path.at(-1)?.to ?? chart.start) : '')
  const node = $derived(chart?.nodes.get(current))
  const out = $derived(chart ? chart.edges.filter((e) => e.from === current) : [])
  /** A step with one plain arrow out is a "do this, then Next" card, not a question. */
  const isStep = $derived(out.length === 1 && out[0].label === '')
  const done = $derived(chart ? isEnd(chart, current) : false)

  const text = (id: string) => chart?.nodes.get(id)?.text ?? id

  function choose(choice: string, to: string) {
    path = [...path, { id: current, choice, to }]
    void reveal()
  }

  /** Go back to an earlier step and drop the answers after it. */
  function backTo(i: number) {
    path = path.slice(0, i)
    void reveal()
  }

  function restart() {
    path = []
    void reveal()
  }

  async function reveal() {
    await tick()
    card?.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })
  }

  type Transition = (node: Element) => TransitionConfig
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

  // The one moment: the answered question settles into the trail, the line draws down from it,
  // and the next card rises in at the end of the line.
  const settle: Transition = () => ({
    duration: reduced() ? 0 : 260,
    easing: expoOut,
    css: (t: number, u: number) =>
      `opacity:${0.3 + 0.7 * t};transform:translateY(${u * 14}px) scale(${1 + u * 0.04})`,
  })

  const draw: Transition = () => ({
    delay: reduced() ? 0 : 120,
    duration: reduced() ? 0 : 300,
    easing: expoOut,
    css: (t: number) => `transform:scaleY(${t})`,
  })

  const rise: Transition = () => ({
    delay: reduced() ? 0 : 280,
    duration: reduced() ? 0 : 460,
    easing: expoOut,
    css: (t: number, u: number) =>
      `opacity:${t};transform:translateY(${u * 18}px);filter:blur(${u * 6}px)`,
  })
</script>

<div class="flow">
  {#if !chart}
    <section class="problem" role="alert">
      <p class="problem-title">This flow chart cannot be read</p>
      <p>{parsed.ok ? '' : parsed.message}</p>
    </section>
  {:else}
    <header>
      <h2>{chart.title || 'Flow chart'}</h2>
      <p class="help">Tap an answer to go to the next step. Tap an earlier answer to change it.</p>
    </header>

    <div class="track">
      {#if path.length > 0}
        <ol class="trail" aria-label="Your answers">
          {#each path as s, i (i)}
            <li in:settle>
              <span class="rail" aria-hidden="true">
                <span class="dot"></span>
                <span class="line" in:draw></span>
              </span>
              <button type="button" class="past" onclick={() => backTo(i)}>
                <span class="past-q">{text(s.id)}</span>
                <span class="chip">{s.choice}</span>
                <span class="visually-hidden">Change this answer</span>
              </button>
            </li>
          {/each}
        </ol>
      {/if}

      {#key path.length}
        <section class={['now', { end: done }]} aria-labelledby="now-text" bind:this={card} in:rise>
          <span class="rail" aria-hidden="true">
            {#if path.length > 0}<span class="stub"></span>{/if}<span class="ring"></span>
          </span>
          <div class="card">
            <p id="now-text" class={['now-text', { question: !isStep && !done }]}>
              {#if done}<span class="end-mark" aria-hidden="true">
                  <Glyph name="flag" size={22} />
                </span>{/if}{node?.text}
            </p>

            {#if isStep}
              <button type="button" class="primary" onclick={() => choose('Done', out[0].to)}>
                Next
              </button>
            {:else if !done}
              <div class="group choices" role="group" aria-labelledby="now-text">
                {#each out as e, i (i)}
                  <button
                    type="button"
                    class="choice"
                    onclick={() => choose(e.label || text(e.to), e.to)}
                  >
                    <span class="choice-label">{e.label || text(e.to)}</span>
                    <Glyph name="chevronRight" size={16} />
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        </section>
      {/key}
    </div>

    {#if path.length > 0}
      <button type="button" class="secondary" onclick={restart}>Start over</button>
    {/if}
  {/if}
</div>

<style>
  .flow {
    display: grid;
    gap: var(--space-4);
    padding-bottom: var(--space-6);
  }

  h2 {
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  .help {
    margin-top: var(--space-2);
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  /* Rail: a 24px column with the dots and the line that joins the steps. */
  .track {
    display: grid;
  }

  .trail {
    display: grid;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .trail li,
  .now {
    display: grid;
    grid-template-columns: 24px 1fr;
    gap: var(--space-2);
  }

  .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    margin-top: 15px;
    border-radius: 50%;
    background: var(--tint);
  }

  .line {
    flex: 1;
    width: 2px;
    margin-top: 4px;
    border-radius: 1px;
    background: var(--tint);
    opacity: 0.55;
    transform-origin: top;
  }

  .stub {
    width: 2px;
    height: 20px;
    background: var(--tint);
    opacity: 0.55;
  }

  .ring {
    flex: none;
    width: 14px;
    height: 14px;
    margin-top: 20px;
    border-radius: 50%;
    border: 2px solid var(--tint);
    background: var(--bg-bottom);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--tint) 18%, transparent);
  }

  .past {
    display: grid;
    justify-items: start;
    gap: 6px;
    width: 100%;
    padding: 10px var(--space-2) var(--space-4) 0;
    border: 0;
    background: none;
    color: inherit;
    text-align: left;
    font: inherit;
    cursor: pointer;
  }

  .past-q {
    font-size: var(--fs-subhead);
    line-height: 1.35;
    color: var(--ink-2);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .chip {
    padding: 4px 12px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--tint) 16%, transparent);
    color: var(--tint);
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .past:active .chip {
    background: color-mix(in srgb, var(--tint) 26%, transparent);
  }

  .card {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
  }

  .now-text {
    font-size: var(--fs-body);
    line-height: 1.4;
    white-space: pre-line;
  }

  .now-text.question {
    font-size: 1.25rem;
    font-weight: 700;
    line-height: 1.25;
    text-wrap: balance;
  }

  .end .card {
    border: 1.5px solid color-mix(in srgb, var(--tint) 55%, transparent);
    background: color-mix(in srgb, var(--tint) 8%, var(--card));
  }

  .end .now-text {
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.3;
  }

  .end .ring {
    background: var(--tint);
  }

  .stub + .ring {
    margin-top: 0;
  }

  .end-mark {
    float: left;
    margin: 2px var(--space-2) 0 0;
    color: var(--tint);
  }

  .group {
    border-radius: var(--radius-field);
    background: var(--field);
    overflow: hidden;
  }

  .choice + .choice {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 52px;
    padding: 10px var(--space-4);
    border: 0;
    background: none;
    color: inherit;
    text-align: left;
    font: inherit;
    cursor: pointer;
  }

  .choice :global(svg) {
    flex: none;
    color: var(--ink-2);
  }

  .choice:active {
    background: color-mix(in srgb, var(--tint) 14%, transparent);
  }

  .choice-label {
    flex: 1;
    font-size: var(--fs-body);
    font-weight: 600;
  }

  .primary,
  .secondary {
    width: 100%;
    min-height: 54px;
    border: 0;
    border-radius: var(--radius-field);
    font-size: var(--fs-body);
    font-weight: 600;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .primary {
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
  }

  .secondary {
    background: var(--field);
    color: var(--tint);
  }

  .primary:active,
  .secondary:active {
    transform: scale(0.97);
  }

  .problem {
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: color-mix(in srgb, var(--illegal) 12%, var(--card));
  }

  .problem-title {
    font-weight: 700;
    margin-bottom: var(--space-2);
  }
</style>
