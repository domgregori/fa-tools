<script lang="ts">
  import { appUrl, qrPath, shareLink, type ShareResult } from '../lib/share'
  import Glyph from './Glyph.svelte'

  const url = appUrl(location.origin, import.meta.env.BASE_URL)
  const qr = qrPath(url)

  let open = $state(false)
  let result = $state<ShareResult | null>(null)

  const message: Record<ShareResult, string> = {
    shared: 'Link sent.',
    copied: 'Link copied. Paste it in a message.',
    cancelled: '',
    failed: 'Could not share. Let them scan the code instead.',
  }

  async function send() {
    result = await shareLink(navigator, url)
  }
</script>

<div class="group share">
  <button
    type="button"
    class="row toggle"
    aria-expanded={open}
    aria-controls="share-panel"
    onclick={() => (open = !open)}
  >
    <span class="lead-icon"><Glyph name="share" size={20} /></span>
    <span class="label">Share App with another FA</span>
    <span class={['chevron', { open }]}><Glyph name="chevronRight" size={18} /></span>
  </button>

  {#if open}
    <div class="panel" id="share-panel">
      <!-- Always dark on white: camera apps read that best, in light and dark mode. -->
      <svg
        class="qr"
        viewBox="-4 -4 {qr.size + 8} {qr.size + 8}"
        role="img"
        aria-label="QR code for the FA Tools link"
        shape-rendering="crispEdges"
      >
        <rect x="-4" y="-4" width={qr.size + 8} height={qr.size + 8} fill="#fff" />
        <path d={qr.d} fill="#111214" />
      </svg>
      <p class="how">
        Let them scan this with their camera. They need a connection once. After that, it works with
        no signal.
      </p>
      <button type="button" class="send" onclick={send}>
        <Glyph name="share" size={20} />
        Send link
      </button>
      <p class="result" role="status">{result ? message[result] : ''}</p>
    </div>
  {/if}
</div>

<style>
  /* beat SectionPage's shared .group rule (margin: 0) */
  .group.share {
    margin-top: var(--space-6);
  }

  .toggle {
    width: 100%;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    justify-content: flex-start;
  }

  .toggle:active {
    background: var(--field);
  }

  .lead-icon {
    flex: none;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 7px;
    color: #fff;
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.2), transparent 60%), var(--button-fill);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.25);
  }

  .label {
    flex: 1;
    font-weight: 500;
  }

  .chevron {
    display: grid;
    color: var(--ink-2);
    transition: transform var(--dur-state) var(--ease-out);
  }

  .chevron.open {
    transform: rotate(90deg);
  }

  .panel {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-4) var(--space-3);
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .qr {
    width: min(240px, 70vw);
    height: auto;
    border-radius: 14px;
    box-shadow:
      0 0 0 0.5px var(--separator),
      0 4px 14px rgb(0 0 0 / 0.12);
  }

  .how {
    max-width: 34ch;
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
    text-align: center;
  }

  .send {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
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

  .send:active {
    transform: scale(0.97);
  }

  .result {
    min-height: 1.3em;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }
</style>
