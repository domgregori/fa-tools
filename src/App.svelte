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
  import {
    chooseHint,
    createInstallController,
    detectBrowser,
    dismissInstall,
    isInstallDismissed,
    installSteps,
    isStandalone,
  } from './lib/install'
  import { isUpdatePending, updateSW } from './lib/pwa'
  import AboutPage from './shell/AboutPage.svelte'
  import type { Component } from 'svelte'
  import AppFrame from './shell/AppFrame.svelte'
  import Home from './shell/Home.svelte'
  import type { Section } from './shell/sections'
  import SettingsPage from './shell/SettingsPage.svelte'
  import TabBar from './shell/TabBar.svelte'
  import UpdateBanner from './shell/UpdateBanner.svelte'

  /** Each tool's screen, loaded when it opens (all files are still in the offline cache). */
  const toolViews: Record<string, () => Promise<{ default: Component }>> = {
    dutyday: () => import('./apps/dutyday/DutydayCalc.svelte'),
  }

  /** Hash routes keep GitHub Pages and the offline cache simple: #/, #/settings, #/about, #/<app id>. */
  function currentRoute(): string {
    return location.hash.replace(/^#\/?/, '')
  }

  let route = $state(currentRoute())
  let favorites = $state(readJSON<string[]>(FAVORITES_KEY, DEFAULT_FAVORITES))
  let lastAnswer = $state(readJSON<LastAnswer | null>(LAST_ANSWER_KEY, null))
  let appearance = $state(readJSON<Appearance>(APPEARANCE_KEY, 'system'))
  /** A new version waits; the user decides when to reload. */
  let updateReady = $state(isUpdatePending())

  // Install help: listen from the start, because the browser can offer the prompt at any time.
  let installTick = $state(0)
  let installDismissed = $state(isInstallDismissed())
  const install = createInstallController(window, () => installTick++)
  const browser = detectBrowser(navigator.userAgent, navigator.maxTouchPoints)
  const steps = installSteps(browser)
  const installHint = $derived.by(() => {
    void installTick
    return chooseHint({
      standalone: isStandalone(window) || install.installed(),
      dismissed: installDismissed,
      browser,
      canPrompt: install.canPrompt(),
    })
  })

  function hideInstall() {
    dismissInstall()
    installDismissed = true
  }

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
    const onNeedRefresh = () => (updateReady = true)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('pwa:need-refresh', onNeedRefresh)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('pwa:need-refresh', onNeedRefresh)
      install.destroy()
    }
  })

  $effect(() => {
    const names = { apps: 'FA Tools', settings: 'Settings · FA Tools', about: 'About · FA Tools' }
    document.title = openApp ? `${openApp.name} · FA Tools` : names[section]
  })
</script>

{#if updateReady}
  <UpdateBanner onReload={() => void updateSW(true)} onLater={() => (updateReady = false)} />
{/if}

{#if openApp}
  <AppFrame
    title={openApp.name}
    favorite={favorites.includes(openApp.id)}
    onToggleFavorite={() => toggleFavorite(openApp.id)}
  >
    {#await toolViews[openApp.id]?.() then view}
      {#if view}
        <view.default />
      {/if}
    {/await}
  </AppFrame>
{:else}
  {#if section === 'settings'}
    <SettingsPage {appearance} onAppearance={setAppearance} />
  {:else if section === 'about'}
    <AboutPage />
  {:else}
    <Home
      {favorites}
      {lastAnswer}
      {installHint}
      installSteps={steps}
      onInstall={() => void install.prompt()}
      onDismissInstall={hideInstall}
    />
  {/if}
  <TabBar current={section} />
{/if}
