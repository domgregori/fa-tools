<script lang="ts">
  import type { ToolApp } from '../apps/registry'
  import { qrPath, shareLink, toolUrl } from '../lib/share'
  import Glyph from './Glyph.svelte'
  import Popup from './Popup.svelte'

  // Share one tool: a QR code and a link that open FA Tools with the tool marked on Apps
  // ('#/showapp/<id>'). The code is made on the phone, so it shows with no signal.
  let { app, onClose }: { app: ToolApp; onClose: () => void } = $props()

  const url = $derived(toolUrl(location.origin, import.meta.env.BASE_URL, app.id))
  const qr = $derived(qrPath(url))

  let status = $state('')

  async function send() {
    const result = await shareLink(navigator, url, `FA Tools: ${app.name}. ${app.description}`)
    status =
      result === 'shared'
        ? 'Link sent.'
        : result === 'copied'
          ? 'Link copied. Paste it in a message.'
          : result === 'failed'
            ? 'Could not share. Let them scan the code instead.'
            : ''
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      status = 'Link copied. Paste it in a message.'
    } catch {
      status = 'Could not copy the link.'
    }
  }
</script>

<Popup label="Share {app.name}" kicker="Share Tool" title={app.name} {onClose}>
  <!-- Always dark on white: camera apps read that best, in light and dark mode. -->
  <svg
    class="qr"
    viewBox="-4 -4 {qr.size + 8} {qr.size + 8}"
    role="img"
    aria-label="QR code for the link to {app.name}"
    shape-rendering="crispEdges"
  >
    <rect x="-4" y="-4" width={qr.size + 8} height={qr.size + 8} fill="#fff" />
    <path d={qr.d} fill="#111214" />
  </svg>
  <p class="how">
    Let them scan this with their camera. FA Tools opens with {app.name} marked on Apps.
  </p>
  <p class="url">{url}</p>
  <p class="status" role="status">{status}</p>
  {#snippet actions(close)}
    <div class="buttons">
      <button type="button" class="send" onclick={send}>
        <Glyph name="share" size={20} /> Send link
      </button>
      <button type="button" class="plain" onclick={copy}>
        <Glyph name="copy" size={18} /> Copy link
      </button>
      <button type="button" class="plain" onclick={close}>Done</button>
    </div>
  {/snippet}
</Popup>

<style>
  .qr {
    justify-self: center;
    width: min(220px, 62vw);
    height: auto;
    border-radius: 14px;
    box-shadow:
      0 0 0 0.5px var(--separator),
      0 4px 14px rgb(0 0 0 / 0.12);
  }

  .how {
    margin: 0;
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
    text-align: center;
  }

  /* The link itself, small, so a person can see where it goes. */
  .url {
    margin: 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    text-align: center;
    overflow-wrap: anywhere;
    -webkit-user-select: all;
    user-select: all;
  }

  .status {
    min-height: 1.3em;
    margin: 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
    text-align: center;
  }

  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }

  .send,
  .plain {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 50px;
    border: 0;
    border-radius: var(--radius-field);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .send {
    grid-column: 1 / -1;
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
  }

  .plain {
    background: var(--field);
    color: var(--tint);
  }

  .send:active,
  .plain:active {
    transform: scale(0.97);
  }

  .send:focus-visible,
  .plain:focus-visible {
    outline: 3px solid var(--focus, var(--tint));
    outline-offset: 2px;
  }
</style>
