<script lang="ts" module>
  // content/links/links.csv; the e2e build uses tests/data/links.csv (vite.config.ts).
  import committed from 'links-csv?raw'
  import { cachedContent, fetchContent } from '../../lib/remote'
  import { parseCsv } from '../contacts/csv'
  import {
    display,
    listProblems,
    readLinks,
    searchText,
    webLinks,
    type Link,
    type WebLink,
  } from './links'

  /** The file on GitHub (src/lib/remote.ts): a new link shows with no app update. */
  const PATH = 'content/links/links.csv'

  function build(text: string): Array<Link & { web: WebLink[]; hay: string }> {
    // The file keeps "->" as typed; the screen shows an arrow.
    return readLinks(parseCsv(text)).map((l) => ({
      ...l,
      title: display(l.title),
      info: display(l.info),
      notes: display(l.notes),
      web: webLinks(l.link).map((w) => ({ ...w, label: display(w.label) })),
      hay: searchText(l),
    }))
  }

  /** A downloaded file is used only when it can be read and has no problems. */
  function usable(text: string): boolean {
    const list = readLinks(parseCsv(text))
    return list.length > 0 && listProblems(list).length === 0
  }

  /** The text in use: a newer copy from GitHub when there is one, else the built file. */
  function load(text: string) {
    try {
      return build(text)
    } catch {
      return build(committed)
    }
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'

  let links = $state(load(cachedContent(PATH, committed)))
  onMount(() => {
    void fetchContent(PATH, committed, usable).then((text) => {
      if (text) links = load(text)
    })
  })

  let query = $state('')
  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean))
  // Search reads the title, info, notes and tags (the tags do not show).
  const shown = $derived(links.filter((l) => words.every((w) => l.hay.includes(w))))

  let status = $state('')
  let statusTimer = 0

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      status = 'Link copied'
    } catch {
      status = 'Could not copy the link'
    }
    clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => (status = ''), 2500)
  }
</script>

<div class="links">
  <label class="search">
    <span class="visually-hidden">Search links</span>
    <Glyph name="search" size={20} />
    <input
      type="search"
      bind:value={query}
      placeholder="Search links"
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="search"
    />
  </label>

  <p class="login-note">
    <strong>Note:</strong> Most of these links only work <strong>after</strong> you have logged in to
    Jetnet or Crew Portal.
  </p>

  {#if shown.length === 0}
    <div class="empty">
      <p>No link matches “{query.trim()}”.</p>
      <button type="button" class="reset" onclick={() => (query = '')}>Show all links</button>
    </div>
  {:else}
    <ul class="group" aria-label="Links">
      {#each shown as l (l.title + l.link)}
        <li class="item">
          <span class="title">{l.title}</span>
          {#if l.info}<span class="info">{l.info}</span>{/if}
          {#if l.notes}<p class="notes">{l.notes}</p>{/if}
          {#if l.web.length === 1}
            {@render actions(
              l.web[0].url,
              `Open ${l.title}`,
              `Copy the link to ${l.title}`,
              'Open',
            )}
          {:else}
            <!-- Two or more links: one line for each, with its label. -->
            {#each l.web as w (w.url)}
              {@render actions(
                w.url,
                `Open ${l.title}: ${w.label}`,
                `Copy the link to ${l.title}: ${w.label}`,
                w.label,
              )}
            {/each}
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#snippet actions(url: string, openName: string, copyName: string, text: string)}
    <div class="actions">
      <a
        class="action"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="{openName} (opens in a new tab)"
      >
        <Glyph name="openExternal" size={17} />
        {text}
      </a>
      <button type="button" class="action" aria-label={copyName} onclick={() => copy(url)}>
        <Glyph name="copy" size={17} /> Copy link
      </button>
    </div>
  {/snippet}

  <p class={['toast', { shown: status !== '' }]} role="status">{status}</p>
</div>

<style>
  .links {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding-bottom: var(--space-6);
  }

  .search {
    position: sticky;
    top: calc(var(--safe-top) + 56px);
    z-index: 5;
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: 44px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--ink-2);
    -webkit-backdrop-filter: blur(20px);
    backdrop-filter: blur(20px);
  }

  .search:focus-within {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .search input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    background: none;
    color: var(--ink);
    font-size: var(--fs-body);
    outline: none;
  }

  .search input::placeholder {
    color: var(--ink-2);
  }

  /* The note under the search: small, as a footnote, with a tint bar like the link notes. */
  .login-note {
    margin: calc(var(--space-2) * -1) var(--space-2) 0;
    padding: 2px 0 2px 10px;
    border-left: 3px solid color-mix(in srgb, var(--tint) 55%, transparent);
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .login-note strong {
    color: var(--ink);
    font-weight: 600;
  }

  /* One card for each link, with a gap between them. */
  .group {
    display: grid;
    gap: var(--space-2);
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .item {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 12px var(--space-4) 14px;
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .title {
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink);
  }

  .info {
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  /* Notes: a thin tint bar at the left, as a quote, in smaller text. */
  .notes {
    margin: 6px 0 0;
    padding: 2px 0 2px 10px;
    border-left: 3px solid color-mix(in srgb, var(--tint) 55%, transparent);
    color: var(--ink-2);
    font-size: var(--fs-footnote);
    line-height: 1.4;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }

  /* Two or more links: the lines are closer together than the gap above the first one. */
  .actions + .actions {
    margin-top: 6px;
  }

  .action {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--tint) 14%, transparent);
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
  }

  .action:active {
    filter: brightness(0.92);
  }

  .action:focus-visible,
  .reset:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4);
    color: var(--ink-2);
    text-align: center;
  }

  .empty p {
    margin: 0;
  }

  .reset {
    min-height: 44px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--tint);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  /* "Link copied": a short note above the bottom edge. */
  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(var(--safe-bottom, 0px) + 24px);
    z-index: 20;
    margin: 0;
    padding: 10px 16px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--bg-bottom);
    font-size: var(--fs-subhead);
    font-weight: 600;
    white-space: nowrap;
    box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
    opacity: 0;
    transform: translate(-50%, 8px);
    pointer-events: none;
    transition:
      opacity var(--dur-state) var(--ease-out),
      transform var(--dur-state) var(--ease-out);
  }

  .toast.shown {
    opacity: 1;
    transform: translate(-50%, 0);
  }

  @media (prefers-reduced-motion: reduce) {
    .toast {
      transition: none;
    }
  }
</style>
