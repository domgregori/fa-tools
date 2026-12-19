<script lang="ts">
  import { apps, orderByFavorites, searchApps } from '../apps/registry'
  import type { InstallHint, InstallStep } from '../lib/install'
  import type { LastAnswer } from '../lib/storage'
  import AppIcon from './AppIcon.svelte'
  import Glyph from './Glyph.svelte'
  import InstallCard from './InstallCard.svelte'
  import LastAnswerCard from './LastAnswerCard.svelte'

  let {
    favorites,
    lastAnswer,
    installHint = null,
    installSteps = [],
    onInstall = () => {},
    onDismissInstall = () => {},
  }: {
    favorites: string[]
    lastAnswer: LastAnswer | null
    installHint?: InstallHint
    installSteps?: InstallStep[]
    onInstall?: () => void
    onDismissInstall?: () => void
  } = $props()

  let query = $state('')

  const ordered = $derived(orderByFavorites(apps, favorites))
  const results = $derived(searchApps(query, ordered))
  const searching = $derived(query.trim().length > 0)
</script>

<div class="home">
  <header>
    <h1>FA Tools</h1>
  </header>

  <main>
    <h2 class="visually-hidden">{searching ? 'Search results' : 'Tools'}</h2>
    {#if results.length > 0}
      <ul class="grid">
        {#each results as app (app.id)}
          <li><AppIcon {app} favorite={favorites.includes(app.id)} /></li>
        {/each}
      </ul>
    {:else}
      <p class="empty">
        No tools match “{query.trim()}”. Try a word like <em>duty</em>, <em>legal</em> or
        <em>block</em>.
      </p>
    {/if}

    {#if !searching}
      <section class="last" aria-label="Last answer">
        {#if lastAnswer}
          <LastAnswerCard answer={lastAnswer} />
        {:else}
          <div class="hint">
            <p class="hint-title">Your last answer shows here</p>
            <p>
              Open a tool and answer its questions. The result stays on this phone, so you can find
              it again with no signal.
            </p>
          </div>
        {/if}
      </section>

      {#if installHint}
        <InstallCard
          hint={installHint}
          steps={installSteps}
          {onInstall}
          onDismiss={onDismissInstall}
        />
      {/if}
    {/if}
  </main>

  <div class="bottom">
    <label class="search">
      <span class="visually-hidden">Search tools and tags</span>
      <Glyph name="search" size={20} />
      <input
        type="search"
        bind:value={query}
        placeholder="Search tools and tags"
        autocomplete="off"
        enterkeyhint="search"
      />
      {#if searching}
        <button type="button" class="clear" onclick={() => (query = '')} aria-label="Clear search">
          <Glyph name="clear" size={18} />
        </button>
      {/if}
    </label>
  </div>
</div>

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
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-1) var(--space-3);
    flex-wrap: wrap;
  }

  h1 {
    font-size: var(--fs-large-title);
    font-weight: 700;
    letter-spacing: -0.012em;
    line-height: 1.15;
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
    grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
    gap: var(--space-5) var(--space-3);
    justify-items: center;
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

  .last {
    margin-top: var(--space-4);
  }

  .hint {
    display: grid;
    gap: 6px;
    padding: var(--space-4);
    border-radius: var(--radius-card);
    border: 1.5px dashed var(--separator);
    color: var(--ink-2);
    font-size: var(--fs-subhead);
    line-height: 1.4;
  }

  .hint-title {
    color: var(--ink);
    font-weight: 600;
  }

  .bottom {
    position: fixed;
    left: 0;
    right: 0;
    bottom: calc(var(--tabbar-h) + var(--safe-bottom));
    padding-bottom: var(--space-3);
    z-index: 15;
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
