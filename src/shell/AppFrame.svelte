<script lang="ts">
  import type { Snippet } from 'svelte'
  import Glyph from './Glyph.svelte'

  let {
    title,
    favorite,
    onToggleFavorite,
    backLabel = 'Apps',
    onBack,
    children,
  }: {
    title: string
    /** Where the back button goes: 'Apps' (home), or the tool a link came from. */
    backLabel?: string
    /** When set, the back button returns to the previous screen instead of Apps. */
    onBack?: () => void
    favorite: boolean
    /** Leave out for a tool that cannot be a favorite: then no star. */
    onToggleFavorite?: () => void
    children: Snippet
  } = $props()
</script>

<div class="frame">
  <header class="bar">
    <a
      class="back"
      href="#/"
      onclick={(e) => {
        if (onBack) {
          e.preventDefault()
          onBack()
        }
      }}
    >
      <Glyph name="chevronLeft" size={24} />
      <span>{backLabel}</span>
    </a>
    <h1>{title}</h1>
    {#if onToggleFavorite}<button
        type="button"
        class={['star', { on: favorite }]}
        aria-pressed={favorite}
        aria-label={favorite ? `Remove ${title} from favorites` : `Add ${title} to favorites`}
        onclick={onToggleFavorite}
      >
        <Glyph name="star" size={24} filled={favorite} />
      </button>{/if}
  </header>
  <main class="content">
    {@render children()}
  </main>
</div>

<style>
  .frame {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  .bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    min-height: 44px;
    padding: calc(var(--safe-top) + 4px) var(--space-2) 4px;
    background: linear-gradient(180deg, var(--bar-sheen), transparent 70%), var(--bar);
    -webkit-backdrop-filter: blur(20px) saturate(1.4);
    backdrop-filter: blur(20px) saturate(1.4);
    /* light line over the hairline at the bottom edge: the early-iOS bevel */
    border-bottom: 0.5px solid var(--separator);
    box-shadow: inset 0 -1px 0 var(--bar-edge);
  }

  .back {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    padding-right: var(--space-2);
    color: var(--tint);
    /* px: the bar keeps its height with Settings → Text size (tools place sticky parts under it). */
    font-size: 17px;
    text-decoration: none;
  }

  .back:active {
    color: var(--tint-press);
  }

  h1 {
    font-size: 17px;
    font-weight: 600;
    text-align: center;
  }

  .star {
    justify-self: end;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--tint);
    transition:
      color var(--dur-state) var(--ease-out),
      transform var(--dur-press) var(--ease-out);
  }

  .star.on {
    color: #f5a400;
  }

  .star:active {
    transform: scale(0.88);
  }

  .content {
    flex: 1;
    width: 100%;
    max-width: 560px;
    margin-inline: auto;
    padding: var(--space-5) var(--space-4) calc(var(--safe-bottom) + var(--space-6));
  }
</style>
