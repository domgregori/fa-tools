<script lang="ts">
  import { onMount } from 'svelte'
  import { findApp } from './apps/registry'
  import { devMode } from './lib/dev-mode.svelte'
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
  import { currentNews, fetchNews, launchPopup, markSeen, newsToShow } from './lib/onboarding'
  import { codeFromRoute } from './lib/transfer'
  import ImportPage from './shell/ImportPage.svelte'
  import LeavePage from './shell/LeavePage.svelte'

  /** Each tool's screen, loaded when it opens (all files are still in the offline cache). */
  /** A tool's screen. param is the rest of the route ('#/cba/11.F.1' → '11.F.1'). */
  type ToolView = Component<{ param?: string }>
  const toolViews: Record<string, () => Promise<{ default: ToolView }>> = {
    dutyday: () => import('./apps/dutyday/DutydayCalc.svelte') as Promise<{ default: ToolView }>,
    cba: () => import('./apps/cba/CbaReader.svelte'),
    breaks: () => import('./apps/breaks/BreaksCalc.svelte') as Promise<{ default: ToolView }>,
    pay: () => import('./apps/pay/PayProtection.svelte') as Promise<{ default: ToolView }>,
    contacts: () => import('./apps/contacts/Contacts.svelte') as Promise<{ default: ToolView }>,
    'cs-dial': () => import('./apps/csdial/CsDial.svelte') as Promise<{ default: ToolView }>,
    'pay-rate': () => import('./apps/payrate/PayRate.svelte') as Promise<{ default: ToolView }>,
    holidays: () => import('./apps/holidays/Holidays.svelte') as Promise<{ default: ToolView }>,
    hbr: () => import('./apps/hbr/HbrDoubleUp.svelte') as Promise<{ default: ToolView }>,
    codes: () => import('./apps/codes/Codes.svelte') as Promise<{ default: ToolView }>,
    boarding: () => import('./apps/boarding/Boarding.svelte') as Promise<{ default: ToolView }>,
    rap: () => import('./apps/rap/RapCalc.svelte') as Promise<{ default: ToolView }>,
    links: () => import('./apps/links/Links.svelte') as Promise<{ default: ToolView }>,
    hi1: () => import('./apps/hi1/Hi1Reader.svelte') as Promise<{ default: ToolView }>,
    vacation: () => import('./apps/vacation/Vacation.svelte') as Promise<{ default: ToolView }>,
    schedule: () => import('./apps/schedule/Schedule.svelte') as Promise<{ default: ToolView }>,
    share: () => import('./apps/share/ShareTool.svelte') as Promise<{ default: ToolView }>,
    donate: () => import('./apps/donate/DonateTool.svelte') as Promise<{ default: ToolView }>,
  }

  /** Hash routes keep GitHub Pages and the offline cache simple: #/, #/settings, #/about, #/<app id>. */
  function currentRoute(): string {
    return location.hash.replace(/^#\/?/, '')
  }

  /**
   * '#/showapp/<app id>' (a link to a tool, for example in a message): Apps opens with that tool
   * marked and pulsing, until a tool opens. The address becomes '#/' at once, so Back and a
   * reload do not start the pulse again.
   */
  let spotlight = $state<string | null>(null)
  function takeSpotlight(r: string): string {
    const m = /^showapp\/([^/?#]+)/.exec(r)
    if (!m) return r
    let id = ''
    try {
      id = decodeURIComponent(m[1])
    } catch {
      // A broken link (a bad "%" code): Apps opens with no mark.
    }
    const app = findApp(id)
    spotlight = app && (!app.dev || devMode.on) ? app.id : null
    history.replaceState(history.state, '', `${location.pathname}${location.search}#/`)
    return ''
  }

  let route = $state(takeSpotlight(currentRoute()))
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
  // A dev tool opens only in dev mode; else its link is like a link to no tool.
  const openApp = $derived.by(() => {
    const app = findApp(appId)
    return app && (!app.dev || devMode.on) ? app : undefined
  })
  /** The tool a link came from (for example Dutyday → Contract), so Back returns there. */
  let origin = $state<string | null>(null)
  const originApp = $derived(origin ? findApp(origin) : undefined)
  /** '#/import/<code>': a settings link (see lib/transfer.ts). It shows under Settings. */
  const importCode = $derived(codeFromRoute(route))
  const section: Section = $derived(
    appId === 'settings' || importCode !== null ? 'settings' : route === 'about' ? 'about' : 'apps',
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
  const news = currentNews()
  const firstPopup = codeFromRoute(currentRoute()) === null ? launchPopup(news) : null
  if (firstPopup) markSeen(news)
  let popup = $state(firstPopup)

  // A notice pushed to What's New on GitHub: checked at launch and when the app comes back to
  // the front (an installed app can stay open for days), at most once in 10 minutes.
  const NEWS_CHECK_MS = 10 * 60_000
  let lastNewsCheck = -Infinity
  async function checkNews() {
    if (Date.now() - lastNewsCheck < NEWS_CHECK_MS) return
    lastNewsCheck = Date.now()
    const entries = await fetchNews()
    if (!entries) return
    // First launch: the newest entry counts as seen with the Welcome.
    if (popup?.kind === 'welcome') return markSeen(entries)
    // Not over another popup or the import screen: it shows at the next check or launch.
    if (popup || codeFromRoute(route) !== null) return
    const entry = newsToShow(entries)
    if (!entry) return
    popup = { kind: 'news', entry }
    markSeen(entries)
  }

  function closePopup() {
    popup = null
  }

  onMount(() => {
    applyAppearance(appearance)
    void checkNews()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkNews()
    }
    document.addEventListener('visibilitychange', onVisible)
    const onHash = () => {
      const from = route.split('/')[0]
      route = takeSpotlight(currentRoute())
      const to = route.split('/')[0]
      if (findApp(to)) spotlight = null
      if (to !== from) origin = findApp(from) && findApp(to) ? from : null
      answers = readAnswers()
      window.scrollTo(0, 0)
    }
    const onNeedRefresh = () => (updateReady = true)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('pwa:need-refresh', onNeedRefresh)
    return () => {
      window.removeEventListener('hashchange', onHash)
      document.removeEventListener('visibilitychange', onVisible)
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
    onToggleFavorite={openApp.last ? undefined : () => toggleFavorite(openApp.id)}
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
  {:else if section === 'settings' && param === 'leave'}
    <LeavePage />
  {:else if section === 'settings'}
    <SettingsPage
      {appearance}
      onAppearance={setAppearance}
      {textSize}
      onTextSize={setTextSize}
      focus={param}
    />
  {:else if section === 'about'}
    <AboutPage />
  {:else}
    <Home
      {favorites}
      {spotlight}
      onToggleFavorite={toggleFavorite}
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
