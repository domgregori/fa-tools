<script lang="ts">
  import { appUrl, qrPath, shareLink, type ShareResult } from '../lib/share'
  import Glyph from './Glyph.svelte'

  /** row: a row in About that opens the Share App tool. Off: the QR code and Send link (the tool). */
  let { row = false }: { row?: boolean } = $props()

  const url = appUrl(location.origin, import.meta.env.BASE_URL)
  const qr = qrPath(url)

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

{#if row}
  <div class="group share">
    <a class="row toggle" href="#/share">
      <span class="lead-icon"><Glyph name="share" size={20} /></span>
      <span class="label">Share App with another FA</span>
      <span class="chevron"><Glyph name="chevronRight" size={18} /></span>
    </a>
  </div>
{:else}
  <div class="group share flat">
    <div class="panel">
      <!-- Always dark on white: camera apps read that best, in light and dark mode. A soft band
           of light moves over the code. -->
      <div class="qr-wrap shimmer">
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
      </div>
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
  </div>
{/if}

<style>
  /* beat SectionPage's shared .group rule (margin: 0) */
  .group.share {
    margin-top: var(--space-6);
  }

  /* The Share App tool: the panel alone, in its own card. */
  .group.share.flat {
    margin-top: 0;
    padding-top: var(--space-3);
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .flat .panel {
    box-shadow: none;
  }

  .toggle {
    width: 100%;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-decoration: none;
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

  .panel {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-4) var(--space-3);
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .qr-wrap {
    position: relative;
    display: grid;
    border-radius: 14px;
    overflow: hidden;
  }

  /* A soft diagonal band of light every few seconds. It stays light, so a camera still reads
     the code; with Reduce Motion it does not show. */
  .qr-wrap.shimmer::after {
    content: '';
    position: absolute;
    inset: -20%;
    background: linear-gradient(
      105deg,
      transparent 38%,
      rgb(255 255 255 / 0.55) 47%,
      rgb(190 220 255 / 0.45) 50%,
      rgb(255 255 255 / 0.55) 53%,
      transparent 62%
    );
    transform: translateX(-100%);
    animation: shimmer 4s ease-in-out 0.6s infinite;
    pointer-events: none;
  }

  @keyframes shimmer {
    0% {
      transform: translateX(-100%);
    }
    40%,
    100% {
      transform: translateX(100%);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .qr-wrap.shimmer::after {
      display: none;
    }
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
