<script lang="ts">
  import { onMount } from 'svelte'
  import { findApp } from './apps/registry'
  import {
    APPEARANCE_KEY,
    DEFAULT_FAVORITES,
    FAVORITES_KEY,
    LAST_ANSWER_KEY,
    applyAppearance,
    readJSON,
    writeJSON,
    type Appearance,
    type LastAnswer,
  } from './lib/storage'
  import AboutPage from './shell/AboutPage.svelte'
  import AppFrame from './shell/AppFrame.svelte'
  import Home from './shell/Home.svelte'
  import type { Section } from './shell/sections'
  import SettingsPage from './shell/SettingsPage.svelte'
  import TabBar from './shell/TabBar.svelte'

  /** Hash routes keep GitHub Pages and the offline cache simple: #/, #/settings, #/about, #/<app id>. */
  function currentRoute(): string {
    return location.hash.replace(/^#\/?/, '')
  }

  let route = $state(currentRoute())
  let favorites = $state(readJSON<string[]>(FAVORITES_KEY, DEFAULT_FAVORITES))
  let lastAnswer = $state(readJSON<LastAnswer | null>(LAST_ANSWER_KEY, null))
  let appearance = $state(readJSON<Appearance>(APPEARANCE_KEY, 'system'))

  const openApp = $derived(findApp(route))
  const section: Section = $derived(
    route === 'settings' ? 'settings' : route === 'about' ? 'about' : 'apps',
  )

  function toggleFavorite(id: string) {
    favorites = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id]
    writeJSON(FAVORITES_KEY, favorites)
  }

  function setAppearance(value: Appearance) {
    appearance = value
    writeJSON(APPEARANCE_KEY, value)
    applyAppearance(value)
  }

  onMount(() => {
    applyAppearance(appearance)
    const onHash = () => {
      route = currentRoute()
      lastAnswer = readJSON<LastAnswer | null>(LAST_ANSWER_KEY, null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
    }
  })

  $effect(() => {
    const names = { apps: 'FA Tools', settings: 'Settings · FA Tools', about: 'About · FA Tools' }
    document.title = openApp ? `${openApp.name} · FA Tools` : names[section]
  })
</script>

{#if openApp}
  <AppFrame
    title={openApp.name}
    favorite={favorites.includes(openApp.id)}
    onToggleFavorite={() => toggleFavorite(openApp.id)}
  >
    <p class="soon">{openApp.description}</p>
    <p class="soon muted">This tool is being built.</p>
  </AppFrame>
{:else}
  {#if section === 'settings'}
    <SettingsPage {appearance} onAppearance={setAppearance} />
  {:else if section === 'about'}
    <AboutPage />
  {:else}
    <Home {favorites} {lastAnswer} />
  {/if}
  <TabBar current={section} />
{/if}

<style>
  .soon {
    font-size: var(--fs-body);
    text-align: center;
    margin-top: var(--space-6);
  }

  .muted {
    margin-top: var(--space-2);
    color: var(--ink-2);
    font-size: var(--fs-subhead);
  }
</style>
