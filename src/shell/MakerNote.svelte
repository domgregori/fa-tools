<script lang="ts">
  import { DONATE_URL, outsideHref, platformOf } from '../lib/links'
  import { isStandalone } from '../lib/install'

  /** plain: no card of its own, for use inside a popup that is already a card. */
  let { plain = false }: { plain?: boolean } = $props()

  // In the installed app, open Ko-fi in the phone's own browser, not in a view inside the app.
  // The link keeps its normal address, so a long-press can still copy it.
  function openOutside(e: MouseEvent) {
    const href = outsideHref(
      DONATE_URL,
      platformOf(navigator.userAgent, navigator.maxTouchPoints),
      isStandalone(window),
    )
    if (!href) return
    e.preventDefault()
    location.href = href
    // An older iPhone cannot open Safari this way: the app stays in front, so open the normal
    // link after a moment.
    if (href.startsWith('x-safari-')) {
      window.setTimeout(() => {
        if (document.visibilityState === 'visible') window.open(DONATE_URL, '_blank', 'noopener')
      }, 1200)
    }
  }
</script>

<section class={['note', { plain }]} aria-label="From the maker">
  <p>
    Hey, I'm Dom. Made this app in my spare time to make our crazy lives a little easier. I'm an FA
    myself and did this as a side project. It's free and always will be. But if you are feeling
    generous, you can donate below. Safe travels! :)
  </p>
  <a
    class="donate"
    href={DONATE_URL}
    target="_blank"
    rel="noopener noreferrer"
    onclick={openOutside}
  >
    Donate on Ko-fi
  </a>
</section>

<style>
  /* The maker's own voice: a handwritten-style face for the note only (user choice).
     Latin subset, regular weight, stored with the app so it works offline. */
  @font-face {
    font-family: 'LXGW WenKai Mono TC';
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url('../assets/fonts/lxgw-wenkai-mono-tc-400-latin.woff2') format('woff2');
    unicode-range:
      U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329,
      U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
  }

  .note {
    display: grid;
    gap: var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: var(--shadow-card);
  }

  .note.plain {
    margin: 0;
    padding: 0;
    background: none;
    box-shadow: none;
  }

  p {
    margin: 0;
    font-family: 'LXGW WenKai Mono TC', var(--font);
    font-size: 1.0625rem;
    line-height: 1.55;
  }

  .donate {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 50px;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--button-fill);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-weight: 600;
    text-decoration: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .donate:active {
    transform: scale(0.97);
  }
</style>
