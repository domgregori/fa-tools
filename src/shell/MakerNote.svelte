<script lang="ts">
  import { DONATE_LINKS, outsideHref, platformOf } from '../lib/links'
  import { isStandalone } from '../lib/install'
  import Glyph from './Glyph.svelte'

  let {
    plain = false,
    pay = false,
    onDonate,
  }: {
    /** No card of its own, for use inside a popup that is already a card. */
    plain?: boolean
    /** The Donate tool: a button for each way to donate. Off: one button that opens Donate. */
    pay?: boolean
    /** Called when the Donate button is tapped (the Welcome popup closes). */
    onDonate?: () => void
  } = $props()

  // In the installed app, open a payment page in the phone's own browser, not in a view inside
  // the app. The link keeps its normal address, so a long-press can still copy it.
  function openOutside(e: MouseEvent, url: string) {
    const href = outsideHref(
      url,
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
        if (document.visibilityState === 'visible') window.open(url, '_blank', 'noopener')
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
  {#if pay}
    <ul class="pay" aria-label="Ways to donate">
      {#each DONATE_LINKS as link (link.id)}
        <li>
          <a
            class={['pay-link', { wordmark: link.wordmark }]}
            style:--brand={link.color}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.name}
            onclick={(e) => openOutside(e, link.url)}
          >
            <svg viewBox={link.viewBox} aria-hidden="true"><path d={link.logo} /></svg>
            {#if !link.wordmark}<span>{link.name}</span>{/if}
          </a>
        </li>
      {/each}
    </ul>
  {:else}
    <a class="donate" href="#/donate" onclick={() => onDonate?.()}>
      Donate <Glyph name="heart" size={20} filled />
    </a>
  {/if}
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
    gap: var(--space-2);
    min-height: 50px;
    border-radius: var(--radius-field);
    background:
      linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%),
      linear-gradient(180deg, #f2463c, #d42a21);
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

  /* The ways to donate: two by two, each in its own brand colour with a white logo. */
  .pay {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pay-link {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: 54px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-field);
    background: linear-gradient(180deg, rgb(255 255 255 / 0.18), transparent 60%), var(--brand);
    box-shadow:
      inset 0 1px 0 rgb(255 255 255 / 0.25),
      0 2px 6px rgb(0 0 0 / 0.18);
    color: #fff;
    font-weight: 700;
    text-decoration: none;
    transition: transform var(--dur-press) var(--ease-out);
  }

  .pay-link:active {
    transform: scale(0.97);
  }

  .pay-link:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .pay-link svg {
    flex: none;
    width: 24px;
    height: 24px;
    fill: currentColor;
  }

  .pay-link.wordmark svg {
    width: auto;
    height: 20px;
    aspect-ratio: 24 / 5.2;
  }
</style>
