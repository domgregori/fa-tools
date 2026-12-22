<script lang="ts" module>
  import committed from '../../../content/cs-dial/phone-tree.toml?raw'
  import { cachedContent, fetchContent } from '../../lib/remote'
  import { parseTree, type Choice } from './tree'

  /** The file on GitHub (src/lib/remote.ts). */
  const PATH = 'content/cs-dial/phone-tree.toml'
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'
  import { loginReady, readLogin } from './login'
  import { platformOf } from '../../lib/links'
  import { readJSON, writeJSON } from '../../lib/storage'
  import DialSteps from './DialSteps.svelte'
  import { keysText } from './tree'

  // The newest copy at once (also offline), then the file from GitHub when online.
  let source = $state(cachedContent(PATH, committed))
  const parsed = $derived(parseTree(source))
  onMount(() => {
    void fetchContent(PATH, committed, (t) => parseTree(t).ok).then((text) => {
      if (text) source = text
    })
  })

  // Read again each time the tool opens, so a login set in Settings applies at once.
  const login = readLogin()
  const ready = loginReady(login)

  let query = $state('')
  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean))

  const choices = $derived(parsed.ok ? parsed.tree.choices : [])
  const byPath = $derived(new Map(choices.map((c) => [c.path, c])))

  /** The menus a choice is in, for example "Departments › Crew Scheduling". */
  function trail(c: Choice): string {
    const names: string[] = []
    for (let i = 1; i < c.path.length; i++) {
      const parent = byPath.get(c.path.slice(0, i))
      if (parent) names.push(parent.name)
    }
    return names.join(' › ')
  }

  const hasChildren = (c: Choice) =>
    choices.some((o) => o.path.length === c.path.length + 1 && o.path.startsWith(c.path))

  /**
   * "Main menu" holds the choices that start with a number. A top choice that starts with # or *
   * (Departments) has its own card, without its own row: the card title names it.
   */
  const groups = $derived.by(() => {
    const matches = (c: Choice) => {
      const hay = `${c.path} ${c.name} ${c.note} ${trail(c)}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }
    // Pinned choices, in the order they were pinned. They also stay in their own menu.
    const pins = pinned.flatMap((p) => {
      const c = byPath.get(p)
      return c && matches(c) ? [c] : []
    })
    const out = [{ title: PINNED, key: '', list: pins }]
    for (const top of choices.filter((c) => c.depth === 0 && !/^\d/.test(c.path))) {
      const list = choices.filter((c) => c.path.startsWith(top.path) && c !== top && matches(c))
      out.push({ title: top.name, key: top.path, list })
    }
    const main = choices.filter((c) => /^\d/.test(c.path) && matches(c))
    out.push({ title: 'Main menu', key: '', list: main })
    return out.filter((g) => g.list.length > 0)
  })

  /** Depth inside its card: Departments' own choices are at 0, as the first menu's are. */
  const level = (c: Choice) => (/^\d/.test(c.path) ? c.depth : c.depth - 1)

  // Pins: the paths of the choices pinned to the top (as in Contacts). A path that is no longer
  // in the tree shows nothing.
  const PINS_KEY = 'cs-dial-pins'
  const PINNED = 'Pinned'
  let pinned = $state(readJSON<string[]>(PINS_KEY, []).filter((p) => typeof p === 'string'))
  let status = $state('')
  let statusTimer = 0

  function togglePin(c: Choice) {
    pinned = pinned.includes(c.path) ? pinned.filter((p) => p !== c.path) : [...pinned, c.path]
    writeJSON(PINS_KEY, pinned)
    status = pinned.includes(c.path) ? `${c.name} pinned to the top` : `${c.name} unpinned`
    clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => (status = ''), 2500)
  }

  /** "# → 2, then the fleet type, then 1": the keys, with the value CS asks for in its place. */
  function thenText(c: Choice): string {
    if (!c.ask) return keysText(c.path)
    const rest = c.path.slice(c.askAt)
    return (
      `${keysText(c.path.slice(0, c.askAt))}, then the ${c.ask.title.toLowerCase()}` +
      (rest ? `, then ${keysText(rest)}` : '')
    )
  }

  /** Call CS: the number and the login, then you choose from the menu yourself. */
  const callCs: Choice = { path: '', name: 'Call CS', note: '', depth: 0, ask: null, askAt: 0 }

  function label(c: Choice): string {
    return `${c.name}, keys ${[...c.path].join(' ')}`
  }

  // A tap opens the steps for the call; its Dial button makes the call.
  let opened = $state<Choice | null>(null)
  const platform = platformOf(navigator.userAgent, navigator.maxTouchPoints)

  const groupId = (title: string) => 'q-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
</script>

<div class="dial">
  {#if !parsed.ok}
    <section class="problem" role="alert">
      <p class="problem-title">The phone tree cannot be read</p>
      <p>{parsed.message}</p>
    </section>
  {:else}
    {#if !ready}
      <section class="notice" aria-labelledby="notice-title">
        <p class="notice-title" id="notice-title">Add your CS login to quick dial</p>
        <p>
          Quick dial enters your password and employee number, then the menu keys. Until you add
          them, a tap calls {parsed.tree.phone} and shows the keys to press.
        </p>
        <a class="notice-link" href="#/settings/cs-dial">
          Add in Settings <Glyph name="chevronRight" size={16} />
        </a>
      </section>
    {/if}

    <ul class="group">
      <li class="row">
        <button
          type="button"
          class="choice call-cs"
          style:--level={0}
          aria-haspopup="dialog"
          aria-label="Call CS, {parsed.tree.phone}"
          onclick={() => (opened = callCs)}
        >
          <span class="text">
            <span class="name">Call CS</span>
            <span class="sub">
              {parsed.tree.phone}{ready ? ', then your login' : ''}
            </span>
          </span>
          <span class="call" aria-hidden="true"><Glyph name="phone" size={18} /></span>
        </button>
      </li>
    </ul>

    <label class="search">
      <span class="visually-hidden">Search the phone tree</span>
      <Glyph name="search" size={20} />
      <input
        type="search"
        bind:value={query}
        placeholder="Search, for example sick"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="search"
      />
    </label>

    {#if groups.length === 0}
      <p class="empty" role="status">No menu choice matches “{query.trim()}”.</p>
    {:else}
      {#each groups as g (g.title)}
        <section aria-labelledby={groupId(g.title)}>
          <h2 class="group-title" id={groupId(g.title)}>
            {g.title}{#if g.key}<span class="key small" aria-label="key {g.key}">{g.key}</span>{/if}
          </h2>
          <ul class="group">
            {#each g.list as c (c.path)}
              <li class="row">
                <button
                  type="button"
                  class={[
                    'choice',
                    { menu: hasChildren(c) && words.length === 0 && g.title !== PINNED },
                  ]}
                  style:--level={words.length > 0 || g.title === PINNED ? 0 : level(c)}
                  aria-haspopup="dialog"
                  aria-label={label(c)}
                  onclick={() => (opened = c)}
                >
                  <span class="text">
                    <span class="name">{c.name}</span>
                    {#if (words.length > 0 || g.title === PINNED) && trail(c)}<span class="sub">
                        {trail(c)}
                      </span>{/if}
                    {#if c.note}<span class="sub">{c.note}</span>{/if}
                    {#if !ready}<span class="then">
                        Then press {thenText(c)}
                      </span>{/if}
                  </span>
                  <span class="keys" aria-hidden="true">
                    {#each [...c.path] as k, i (i)}<span class="key">{k}</span>{/each}
                  </span>
                  <span class="call" aria-hidden="true"><Glyph name="phone" size={18} /></span>
                </button>
                <button
                  type="button"
                  class={['pin', { on: pinned.includes(c.path) }]}
                  aria-pressed={pinned.includes(c.path)}
                  aria-label="Pin {c.name} to the top"
                  onclick={() => togglePin(c)}
                >
                  <Glyph name="pin" size={18} filled={pinned.includes(c.path)} />
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    {/if}

    <p class="foot">
      {#if ready}
        Logged in as {login?.employee} (<a href="#/settings/cs-dial">change</a>). Tap a choice to
        see the steps for the call.
      {:else}
        {parsed.tree.phone} is {parsed.tree.dial.replace(
          /^\+1(\d{3})(\d{3})(\d{4})$/,
          '1-$1-$2-$3',
        )}.
      {/if}
    </p>

    <p class={['toast', { shown: status !== '' }]} role="status">{status}</p>

    {#if opened}
      <DialSteps
        choice={opened}
        phone={parsed.tree.phone}
        dial={parsed.tree.dial}
        {login}
        {platform}
        onClose={() => (opened = null)}
      />
    {/if}
  {/if}
</div>

<style>
  .dial {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding-bottom: var(--space-6);
  }

  .notice,
  .problem {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    font-size: var(--fs-subhead);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .notice-title,
  .problem-title {
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink);
  }

  .notice-link {
    justify-self: start;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    margin: -6px 0 -10px;
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--tint);
    text-decoration: none;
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

  .group-title {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: var(--space-3) var(--space-4) var(--space-2);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .group {
    list-style: none;
    margin: 0;
    padding: 0;
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .group li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  /* One row: the choice (a button that opens the steps) and its pin. */
  .row {
    display: flex;
    align-items: center;
  }

  /* The name (indented under its menu), the keys to press, and the call icon. */
  .choice {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 48px;
    padding: 10px var(--space-4) 10px calc(var(--space-4) + var(--level) * 18px);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
  }

  .choice:active {
    background: var(--field);
  }

  .choice:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .text {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 2px;
  }

  .name {
    font-size: var(--fs-body);
    line-height: 1.3;
    /* A long word such as ETB/ROTA/TTS/PBS breaks before it runs under the keys. */
    overflow-wrap: anywhere;
  }

  /* A choice that opens a menu: its choices follow, indented. */
  .menu .name {
    font-weight: 600;
  }

  .sub,
  .then {
    font-size: var(--fs-footnote);
    line-height: 1.35;
    color: var(--ink-2);
  }

  .then {
    font-variant-numeric: tabular-nums;
  }

  .keys {
    flex: none;
    display: flex;
    gap: 3px;
  }

  /* Small keypad keys: what the phone sends, in order. */
  .key {
    display: inline-grid;
    place-items: center;
    min-width: calc(22px * var(--text-scale));
    height: calc(24px * var(--text-scale));
    padding: 0 4px;
    border-radius: 6px;
    background: var(--field);
    color: var(--ink);
    font-size: var(--fs-subhead);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  .key.small {
    min-width: 20px;
    height: 20px;
    font-size: var(--fs-caption);
    text-transform: none;
    letter-spacing: 0;
  }

  .call {
    flex: none;
    display: grid;
    place-items: center;
    color: var(--tint);
  }

  /* The pin: 44px wide; the row's right padding moves to it. */
  .pin {
    flex: none;
    display: grid;
    place-items: center;
    align-self: stretch;
    width: 44px;
    margin-left: calc(var(--space-4) * -1 + 4px);
    border: 0;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
    transition: color var(--dur-state) var(--ease-out);
    -webkit-tap-highlight-color: transparent;
  }

  .pin.on {
    color: var(--tint);
  }

  .pin:active {
    background: var(--field);
  }

  .pin:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .call-cs .name {
    font-weight: 600;
  }

  .empty {
    padding: var(--space-5) 0;
    font-size: var(--fs-subhead);
    text-align: center;
    color: var(--ink-2);
  }

  /* The pin status, as in Contacts. */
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

  .foot {
    margin: 0 var(--space-1);
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .foot a {
    color: var(--tint);
  }
</style>
