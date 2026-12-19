<script lang="ts">
  import Glyph from './Glyph.svelte'

  let { onReload, onLater }: { onReload: () => void; onLater: () => void } = $props()

  let reloading = $state(false)

  function reload() {
    reloading = true
    onReload()
  }
</script>

<!-- A notification-style banner at the top: it never covers the search field or the tab bar. -->
<div class="banner" role="status" aria-live="polite">
  <img class="icon" src="{import.meta.env.BASE_URL}pwa-64x64.png" alt="" width="32" height="32" />
  <div class="text">
    <p class="title">Update ready</p>
    <p class="body">Reload for the newest version. Saved answers stay.</p>
  </div>
  <button type="button" class="reload" onclick={reload} disabled={reloading}>
    {reloading ? 'Reloading…' : 'Reload'}
  </button>
  <button type="button" class="later" onclick={onLater} aria-label="Not now">
    <Glyph name="clear" size={22} />
  </button>
</div>

<style>
  .banner {
    position: fixed;
    top: calc(var(--safe-top) + var(--space-2));
    left: var(--space-2);
    right: var(--space-2);
    z-index: 40;
    max-width: 520px;
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-2) var(--space-3) var(--space-3);
    border-radius: 18px;
    background: linear-gradient(180deg, var(--bar-sheen), transparent 70%), var(--bar);
    -webkit-backdrop-filter: blur(24px) saturate(1.4);
    backdrop-filter: blur(24px) saturate(1.4);
    box-shadow:
      inset 0 1px 0 var(--bar-edge),
      0 0 0 0.5px var(--separator),
      0 10px 30px rgb(0 0 0 / 0.18),
      0 2px 6px rgb(0 0 0 / 0.1);
    animation: drop 420ms var(--ease-out) both;
  }

  @keyframes drop {
    from {
      transform: translateY(calc(-100% - var(--safe-top) - 16px));
      filter: blur(4px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .banner {
      animation: fade 200ms linear both;
    }

    @keyframes fade {
      from {
        opacity: 0;
      }
    }
  }

  .icon {
    flex: none;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);
  }

  .text {
    flex: 1;
    min-width: 0;
  }

  .title {
    font-size: var(--fs-subhead);
    font-weight: 600;
  }

  .body {
    margin-top: 1px;
    font-size: var(--fs-footnote);
    line-height: 1.35;
    color: var(--ink-2);
  }

  .reload {
    flex: none;
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 1px 3px rgb(0 0 0 / 0.18);
    color: #fff;
    font-size: var(--fs-subhead);
    font-weight: 600;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .reload:active {
    transform: scale(0.96);
  }

  .reload:disabled {
    opacity: 0.7;
  }

  .later {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-left: calc(var(--space-2) * -1);
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
  }
</style>
