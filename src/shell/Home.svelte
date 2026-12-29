<script lang="ts">
  import { orderByFavorites, searchApps, shownApps, type ToolApp } from '../apps/registry'
  import { devMode } from '../lib/dev-mode.svelte'
  import type { InstallHint, InstallStep } from '../lib/install'
  import { readJSON, writeJSON, type LastAnswer } from '../lib/storage'
  import AppIcon from './AppIcon.svelte'
  import Glyph from './Glyph.svelte'
  import InstallCard from './InstallCard.svelte'
  import HomeCards from './HomeCards.svelte'
  import ToolMenu from './ToolMenu.svelte'
  import ToolShare from './ToolShare.svelte'

  let {
    favorites,
    spotlight = null,
    answers,
    onHideAnswer,
    installHint = null,
    installSteps = [],
    onInstall = () => {},
    onDismissInstall = () => {},
    onToggleFavorite = () => {},
  }: {
    favorites: string[]
    /** A tool that a '#/showapp/<id>' link points to: it is marked and pulses. */
    spotlight?: string | null
    /** Answer cards to show, newest first. */
    answers: LastAnswer[]
    onHideAnswer: (appId: string) => void
    installHint?: InstallHint
    installSteps?: InstallStep[]
    onInstall?: () => void
    onDismissInstall?: () => void
    onToggleFavorite?: (appId: string) => void
  } = $props()

  let query = $state('')

  // A long press on a tool icon: its menu (favorite, share), then the share card.
  let menu = $state<{ app: ToolApp; from: DOMRect } | null>(null)
  let sharing = $state<ToolApp | null>(null)

  const ordered = $derived(orderByFavorites(shownApps(devMode.on), favorites))
  const results = $derived(searchApps(query, ordered))
  const searching = $derived(query.trim().length > 0)

  // Apps shows every tool on the first open, so a new FA sees them all; "Show fewer tools" keeps
  // one row. Kept on this device only (not in a settings link). A search always shows every match.
  const OPEN_KEY = 'home-tools-open'
  let open = $state(readJSON<boolean>(OPEN_KEY, true))
  let grid = $state<HTMLUListElement>()
  let columns = $state(4)

  $effect(() => {
    writeJSON(OPEN_KEY, open)
  })

  // The number of columns comes from the grid (it changes with the width and the text size).
  $effect(() => {
    const el = grid
    if (!el) return
    const count = () => {
      columns = Math.max(1, getComputedStyle(el).gridTemplateColumns.split(' ').length)
    }
    count()
    const observer = new ResizeObserver(count)
    observer.observe(el)
    return () => observer.disconnect()
  })

  const folds = $derived(!searching && results.length > columns)
  // The linked tool is always on the screen, also when the grid shows one row.
  const spotHidden = $derived(
    !!spotlight && results.findIndex((app) => app.id === spotlight) >= columns,
  )
  // "Show fewer tools" folds the grid also while a linked tool is out of the first row.
  let spotFolded = $state(false)
  $effect(() => {
    void spotlight
    spotFolded = false
  })
  const expanded = $derived(open || (spotHidden && !spotFolded))
  const shown = $derived(folds && !expanded ? results.slice(0, columns) : results)

  // Scroll the linked tool into view (it can be under the cards on a small screen).
  $effect(() => {
    if (!spotlight || !grid) return
    const el = grid.querySelector<HTMLElement>(`[data-app="${CSS.escape(spotlight)}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  })

  // While the search field has focus it rides on top of the on-screen keyboard.
  // iOS does not resize the page for the keyboard: it pans the page up instead, which pushes
  // the results off the top. So undo the pan and lift the field by the keyboard height.
  let typing = $state(false)
  let keyboard = $state(0)

  $effect(() => {
    if (!typing) return
    const vv = window.visualViewport
    const root = document.documentElement
    root.dataset.searchFocus = ''
    if (!vv) return () => delete root.dataset.searchFocus
    const fit = () => {
      if (vv.offsetTop > 0 || window.scrollY > 0) window.scrollTo(0, 0)
      keyboard = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
    }
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => {
      vv.removeEventListener('resize', fit)
      vv.removeEventListener('scroll', fit)
      delete root.dataset.searchFocus
      keyboard = 0
    }
  })
</script>

<div class={['home', { typing }]} style:--keyboard="{keyboard}px">
  <header>
    <!-- The wordmark: FA in ink, Tools in the second ink, then a hairline and "beta". -->
    <h1><span class="fa">FA</span> <span class="tools">Tools</span></h1>
    <span class="rule" aria-hidden="true"></span>
    <span class="beta">beta</span>
  </header>

  <main>
    <!-- Install first: until the app is on the Home Screen, it is the next step. -->
    {#if !searching && installHint}
      <InstallCard
        hint={installHint}
        steps={installSteps}
        {onInstall}
        onDismiss={onDismissInstall}
      />
    {/if}

    <h2 class="visually-hidden">{searching ? 'Search results' : 'Tools'}</h2>
    {#if results.length > 0}
      <ul class="grid" id="tool-grid" bind:this={grid}>
        {#each shown as app (app.id)}
          <li data-app={app.id}>
            <AppIcon
              {app}
              favorite={favorites.includes(app.id)}
              spot={app.id === spotlight}
              onMenu={(tile) => (menu = { app, from: tile.getBoundingClientRect() })}
            />
          </li>
        {/each}
      </ul>
      {#if folds}
        <button
          type="button"
          class="more"
          aria-expanded={expanded}
          aria-controls="tool-grid"
          onclick={() => {
            const was = expanded
            if (was) spotFolded = true
            open = !was
          }}
        >
          {expanded ? 'Show fewer tools' : 'Show all tools'}
          <span class={['chevron', { open: expanded }]}>
            <Glyph name="chevronRight" size={16} />
          </span>
        </button>
      {/if}
    {:else}
      <p class="empty">
        No tools match “{query.trim()}”. Try a word like <em>duty</em>, <em>legal</em> or
        <em>block</em>.
      </p>
    {/if}

    {#if !searching}
      <HomeCards {answers} {onHideAnswer} />
    {/if}
  </main>

  <div class="bottom">
    <label class="search">
      <span class="visually-hidden">Search tools</span>
      <Glyph name="search" size={20} />
      <input
        type="search"
        bind:value={query}
        placeholder="Search tools"
        autocomplete="off"
        enterkeyhint="search"
        onfocus={() => (typing = true)}
        onblur={() => (typing = false)}
        onkeydown={(e) => {
          // The keyboard's Search key closes the keyboard; the results are already shown.
          if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
        }}
      />
      {#if searching}
        <button
          type="button"
          class="clear"
          onpointerdown={(e) => e.preventDefault()}
          onclick={() => (query = '')}
          aria-label="Clear search"
        >
          <Glyph name="clear" size={18} />
        </button>
      {/if}
    </label>
  </div>
</div>

{#snippet toolMenu(m: { app: ToolApp; from: DOMRect })}
  <ToolMenu
    app={m.app}
    from={m.from}
    favorite={favorites.includes(m.app.id)}
    onToggleFavorite={m.app.last ? undefined : () => onToggleFavorite(m.app.id)}
    onShare={() => (sharing = m.app)}
    onClose={() => (menu = null)}
  />
{/snippet}
{#if menu}{@render toolMenu(menu)}{/if}
{#if sharing}
  <ToolShare app={sharing} onClose={() => (sharing = null)} />
{/if}

<style>
  .home {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    padding-top: calc(var(--safe-top) + var(--space-5));
  }

  header,
  main,
  .bottom {
    width: 100%;
    max-width: 560px;
    margin-inline: auto;
    padding-inline: var(--space-5);
  }

  header {
    display: flex;
    justify-content: center;
    align-items: center;
  }

  h1 {
    font-size: var(--fs-large-title);
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.15;
  }

  .tools {
    color: var(--ink-2);
  }

  /* A hairline between the name and the beta tag, as high as the capitals. */
  .rule {
    flex: none;
    width: 1px;
    height: 0.65em;
    margin: 0 12px 0 14px;
    background: var(--separator);
    box-shadow: 0 0 0 0.5px var(--separator);
    font-size: var(--fs-large-title);
  }

  .beta {
    font-size: var(--fs-body);
    font-weight: 600;
    font-variant-caps: all-small-caps;
    letter-spacing: 0.08em;
    color: var(--tint);
  }

  main {
    flex: 1;
    /* room for the fixed search field and tab bar */
    padding-bottom: calc(var(--tabbar-h) + 72px + var(--safe-bottom));
  }

  .grid {
    list-style: none;
    margin: 0;
    padding: var(--space-5) 0 var(--space-3);
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(78px * var(--text-scale)), 1fr));
    gap: var(--space-5) var(--space-3);
    justify-items: center;
  }

  /* Opens and closes the rest of the tools, under the first row. */
  .more {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    min-height: 44px;
    margin-bottom: var(--space-2);
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    cursor: pointer;
  }

  .more:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
    border-radius: 10px;
  }

  .chevron {
    display: inline-flex;
    transform: rotate(90deg);
    transition: transform var(--dur-press) var(--ease-out);
  }

  .chevron.open {
    transform: rotate(-90deg);
  }

  .empty {
    padding: var(--space-6) 0;
    color: var(--ink-2);
    font-size: var(--fs-subhead);
    text-align: center;
  }

  .empty em {
    font-style: normal;
    font-weight: 600;
    color: var(--ink);
  }

  .bottom {
    position: fixed;
    left: 0;
    right: 0;
    bottom: calc(var(--tabbar-h) + var(--safe-bottom));
    padding-bottom: var(--space-3);
    z-index: 15;
  }

  /* Typing: the tab bar hides and the field sits on the keyboard. */
  .typing .bottom {
    bottom: var(--keyboard);
    padding-bottom: var(--space-2);
  }

  .typing main {
    padding-bottom: calc(var(--keyboard) + 72px);
  }

  .search {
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

  .search input::-webkit-search-cancel-button {
    display: none;
  }

  .clear {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    margin-right: -6px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
  }
</style>
