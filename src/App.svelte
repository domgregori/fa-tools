<script lang="ts">
  import { onMount } from 'svelte'
  import { findApp } from './apps/registry'
  import {
    APPEARANCE_KEY,
    DEFAULT_FAVORITES,
    FAVORITES_KEY,
    applyAppearance,
    applyTextSize,
    TEXT_SIZE_KEY,
    type TextSize,
    hideAnswer,
    readAnswers,
    visibleAnswers,
    readJSON,
    writeJSON,
    type Appearance,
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
  import WelcomePopup from './shell/WelcomePopup.svelte'
  import WhatsNewPopup from './shell/WhatsNewPopup.svelte'
  import { launchPopup, markSeen, newsEntries } from './lib/onboarding'
  import { codeFromRoute } from './lib/transfer'
  import ImportPage from './shell/ImportPage.svelte'

  /** Each tool's screen, loaded when it opens (all files are still in the offline cache). */
  /** A tool's screen. param is the rest of the route ('#/cba/11.F.1' → '11.F.1'). */
  type ToolView = Component<{ param?: string }>
  const toolViews: Record<string, () => Promise<{ default: ToolView }>> = {
    dutyday: () => import('./apps/dutyday/DutydayCalc.svelte') as Promise<{ default: ToolView }>,
    cba: () => import('./apps/cba/CbaReader.svelte'),
    breaks: () => import('./apps/breaks/BreaksCalc.svelte') as Promise<{ default: ToolView }>,
    pay: () => import('./apps/pay/PayProtection.svelte') as Promise<{ default: ToolView }>,
    contacts: () => import('./apps/contacts/Contacts.svelte') as Promise<{ default: ToolView }>,
  }

  /** Hash routes keep GitHub Pages and the offline cache simple: #/, #/settings, #/about, #/<app id>. */
  function currentRoute(): string {
    return location.hash.replace(/^#\/?/, '')
  }

  let route = $state(currentRoute())
  let favorites = $state(readJSON<string[]>(FAVORITES_KEY, DEFAULT_FAVORITES))
  let answers = $state(readAnswers())
  let appearance = $state(readJSON<Appearance>(APPEARANCE_KEY, 'system'))
  // Set before the first paint, so the page does not jump from one text size to another.
  let textSize = $state(readJSON<TextSize>(TEXT_SIZE_KEY, 'default'))
  applyTextSize(readJSON<TextSize>(TEXT_SIZE_KEY, 'default'))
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

  /** '#/cba/11.F.1' → tool 'cba' with param '11.F.1'. */
  const appId = $derived(route.split('/')[0])
  const param = $derived(route.split('/').slice(1).join('/'))
  const openApp = $derived(findApp(appId))
  /** The tool a link came from (for example Dutyday → Contract), so Back returns there. */
  let origin = $state<string | null>(null)
  const originApp = $derived(origin ? findApp(origin) : undefined)
  /** '#/import/<code>': a settings link (see lib/transfer.ts). It shows under Settings. */
  const importCode = $derived(codeFromRoute(route))
  const section: Section = $derived(
    route === 'settings' || importCode !== null ? 'settings' : route === 'about' ? 'about' : 'apps',
  )

  function toggleFavorite(id: string) {
    favorites = favorites.includes(id) ? favorites.filter((f) => f !== id) : [...favorites, id]
    writeJSON(FAVORITES_KEY, favorites)
  }

  function setTextSize(value: TextSize) {
    textSize = value
    writeJSON(TEXT_SIZE_KEY, value)
    applyTextSize(value)
  }

  function setAppearance(value: Appearance) {
    appearance = value
    writeJSON(APPEARANCE_KEY, value)
    applyAppearance(value)
  }

  // At most one popup at launch: Welcome on first launch, else a new What's New entry.
  // It counts as seen once it shows, so it never shows twice, however the app is closed.
  // Not over a settings link: the import screen comes first, and the popup shows next time.
  const firstPopup = codeFromRoute(currentRoute()) === null ? launchPopup() : null
  if (firstPopup) markSeen(newsEntries)
  let popup = $state(firstPopup)

  function closePopup() {
    popup = null
  }

  onMount(() => {
    applyAppearance(appearance)
    const onHash = () => {
      const from = route.split('/')[0]
      route = currentRoute()
      const to = route.split('/')[0]
      if (to !== from) origin = findApp(from) && findApp(to) ? from : null
      answers = readAnswers()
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
    document.title = openApp
      ? `${openApp.name} · FA Tools`
      : importCode !== null
        ? 'Import settings · FA Tools'
        : names[section]
  })
</script>

{#if popup?.kind === 'welcome'}
  <WelcomePopup onClose={closePopup} />
{:else if popup?.kind === 'news'}
  <WhatsNewPopup entry={popup.entry} onClose={closePopup} />
{/if}

{#if updateReady}
  <UpdateBanner onReload={() => void updateSW(true)} onLater={() => (updateReady = false)} />
{/if}

{#if openApp}
  <AppFrame
    title={openApp.name}
    favorite={favorites.includes(openApp.id)}
    onToggleFavorite={() => toggleFavorite(openApp.id)}
    backLabel={originApp?.name ?? 'Apps'}
    onBack={originApp ? () => history.back() : undefined}
  >
    {#await toolViews[openApp.id]?.() then view}
      {#if view}
        <view.default {param} />
      {/if}
    {/await}
  </AppFrame>
{:else}
  {#if importCode !== null}
    <ImportPage code={importCode} />
  {:else if section === 'settings'}
    <SettingsPage {appearance} onAppearance={setAppearance} {textSize} onTextSize={setTextSize} />
  {:else if section === 'about'}
    <AboutPage />
  {:else}
    <Home
      {favorites}
      answers={visibleAnswers(answers)}
      onHideAnswer={(id) => {
        hideAnswer(id)
        answers = readAnswers()
      }}
      {installHint}
      installSteps={steps}
      onInstall={() => void install.prompt()}
      onDismissInstall={hideInstall}
    />
  {/if}
  <TabBar current={section} />
{/if}
