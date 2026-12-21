<script lang="ts" module>
  // content/contacts/contacts.csv; the e2e build uses tests/data/contacts.csv (vite.config.ts).
  import committed from 'contacts-csv?raw'
  import { decode } from '../../lib/cipher'
  import { parseInline } from '../../lib/news'
  import { findApp } from '../registry'
  import { cachedContent, fetchContent } from '../../lib/remote'
  import {
    formatPhone,
    mapSecrets,
    phoneProblems,
    readContacts,
    splitPhones,
    type Contact,
  } from './csv'

  /** The file on GitHub (src/lib/remote.ts). */
  const PATH = 'content/contacts/contacts.csv'

  // Phone numbers, emails and links are decoded here, at run time, so the built files hold only
  // the encoded text (see src/lib/cipher.ts).
  type NotePart = { text: string; href?: string; bold?: boolean }

  /**
   * Notes can link to a tool, as in What's New: "[CS Phone Tree](#/cs-phone-tree)" or
   * "[CBA 11.F](#/cba/11.F)". A link to a tool that is not in the app yet shows as plain text,
   * so the link starts to work when the tool is added. Other links show as plain text.
   */
  function noteParts(notes: string): NotePart[] {
    return parseInline(notes).map((p) => {
      if (p.kind === 'bold') return { text: p.text, bold: true }
      const page = p.kind === 'link' ? p.href.slice(2).split('/')[0] : ''
      if (
        p.kind === 'link' &&
        p.href.startsWith('#/') &&
        (findApp(page) || page === 'settings' || page === 'about')
      ) {
        return { text: p.text, href: p.href }
      }
      return { text: p.text }
    })
  }

  function buildContacts(text: string) {
    return mapSecrets(readContacts(text), decode).map((c: Contact) => {
      const notes = noteParts(c.notes)
      return {
        ...c,
        phones: splitPhones(c.phone),
        noteParts: notes,
        // Search reads the words of a link, not its address.
        notesText: notes.map((n) => n.text).join(''),
      }
    })
  }

  /**
   * A downloaded file is used only when it can be read: the columns are there, each contact has
   * a name, each phone is + and digits, and each website is https. Else the app keeps what it has.
   */
  function usable(text: string): boolean {
    const list = buildContacts(text)
    return (
      list.length > 0 &&
      list.every(
        (c) =>
          c.name !== '' &&
          phoneProblems(c.phone).length === 0 &&
          (c.website === '' || c.website.startsWith('https://')),
      )
    )
  }

  const basesOf = (list: { base: string }[]) =>
    [...new Set(list.map((c) => c.base).filter(Boolean))].sort()

  /** A tel: link. "," (pause) and ";" (wait) before a menu choice stay in it. */
  function telHref(phone: string): string {
    return 'tel:' + phone.replace(/[^\d+,;]/g, '')
  }

  /** "Call" for one number; "Call …7883" when a contact has more than one. */
  function callLabel(phone: string, count: number): string {
    return count > 1 ? `Call …${phone.replace(/[,;].*$/, '').slice(-4)}` : 'Call'
  }
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'
  import { readJSON, writeJSON } from '../../lib/storage'

  const BASE_KEY = 'contacts-base'
  const PINS_KEY = 'contacts-pins'

  // The newest copy at once (also offline), then the file from GitHub when online.
  let source = $state(cachedContent(PATH, committed))
  const contacts = $derived(buildContacts(source))
  const bases = $derived(basesOf(contacts))
  onMount(() => {
    void fetchContent(PATH, committed, usable).then((text) => {
      if (text) source = text
    })
  })

  let query = $state('')
  // The base filter is kept: most users look at their own base each time. A base that is not in
  // the list (any more) shows all contacts.
  let chosenBase = $state(readJSON<string>(BASE_KEY, ''))
  const base = $derived(bases.includes(chosenBase) ? chosenBase : '')

  function chooseBase(value: string) {
    chosenBase = value
    writeJSON(BASE_KEY, value)
  }

  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean))

  // Pinned contacts go first, in the order they were pinned, under "Pinned". They show with each
  // base, because a pin means "I need this one". The search still filters them.
  let pinned = $state(readJSON<string[]>(PINS_KEY, []).filter((n) => typeof n === 'string'))

  function togglePin(name: string) {
    pinned = pinned.includes(name) ? pinned.filter((n) => n !== name) : [...pinned, name]
    writeJSON(PINS_KEY, pinned)
    status = pinned.includes(name) ? `${name} pinned to the top` : `${name} unpinned`
    clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => (status = ''), 2500)
  }

  // With a base chosen, only the contacts of that base show; "All bases" shows every contact.
  const shown = $derived(
    contacts.filter((c) => {
      if (base && c.base !== base && !pinned.includes(c.name)) return false
      const hay = `${c.name} ${c.group} ${c.base} ${c.notesText}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }),
  )

  // Groups keep the order of the file (sorted by group when it was encoded), so contacts with
  // no group come first, under General.
  const GENERAL = 'General'
  const groupOf = (c: Contact) => c.group || GENERAL
  const PINNED = 'Pinned'
  const groups = $derived.by(() => {
    const top = pinned.flatMap((n) => shown.filter((c) => c.name === n))
    const rest = shown.filter((c) => !pinned.includes(c.name))
    return [
      ...(top.length > 0 ? [{ title: PINNED, list: top }] : []),
      ...[...new Set(rest.map(groupOf))].map((title) => ({
        title,
        list: rest.filter((c) => groupOf(c) === title),
      })),
    ]
  })

  const emptyText = $derived(
    'No contact matches' +
      (words.length > 0 ? ` “${query.trim()}”` : '') +
      (base ? ` at ${base}` : '') +
      '.',
  )

  let status = $state('')
  let statusTimer = 0

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text)
      status = `${what} copied`
    } catch {
      status = `Could not copy the ${what.toLowerCase()}`
    }
    clearTimeout(statusTimer)
    statusTimer = window.setTimeout(() => (status = ''), 2500)
  }

  const groupId = (title: string) => 'g-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
</script>

<div class="contacts">
  <label class="search">
    <span class="visually-hidden">Search contacts</span>
    <Glyph name="search" size={20} />
    <input
      type="search"
      bind:value={query}
      placeholder="Search contacts"
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      enterkeyhint="search"
    />
  </label>

  {#if bases.length > 1}
    <div class="bases" role="group" aria-label="Base">
      {#each ['', ...bases] as b (b)}
        <button type="button" class="chip" aria-pressed={base === b} onclick={() => chooseBase(b)}>
          {b || 'All bases'}
        </button>
      {/each}
    </div>
  {/if}

  {#if groups.length === 0}
    <div class="empty">
      <p>{emptyText}</p>
      <button
        type="button"
        class="reset"
        onclick={() => {
          query = ''
          chooseBase('')
        }}
      >
        Show all contacts
      </button>
    </div>
  {:else}
    {#each groups as g (g.title)}
      <section aria-labelledby={groupId(g.title)}>
        <h2 class="group-title" id={groupId(g.title)}>
          {g.title}<span class="count">{g.list.length}</span>
        </h2>
        <ul class="group">
          {#each g.list as c (c.name)}
            <li class="contact">
              <div class="who">
                <span class="name">{c.name}</span>
                {#if c.base}<span class="base">{c.base}</span>{/if}
                <button
                  type="button"
                  class={['pin', { on: pinned.includes(c.name) }]}
                  aria-pressed={pinned.includes(c.name)}
                  aria-label="Pin {c.name} to the top"
                  onclick={() => togglePin(c.name)}
                >
                  <Glyph name="pin" size={18} filled={pinned.includes(c.name)} />
                </button>
              </div>
              {#each c.phones as p (p)}
                <div class="number">
                  <span>{formatPhone(p)}</span>
                  <button
                    type="button"
                    class="copy"
                    aria-label="Copy the number {formatPhone(p)} of {c.name}"
                    onclick={() => copy(p, 'Number')}
                  >
                    <Glyph name="copy" size={16} />
                  </button>
                </div>
              {/each}
              {#if c.notes}
                <!-- prettier-ignore -->
                <p class="notes">{#each c.noteParts as n, i (i)}{#if n.href}<a class="note-link" href={n.href}>{n.text}</a>{:else if n.bold}<strong>{n.text}</strong>{:else}{n.text}{/if}{/each}</p>
              {/if}
              {#if c.phones.length > 0 || c.email || c.website}
                <div class="actions">
                  {#each c.phones as p (p)}
                    <a
                      class="action"
                      href={telHref(p)}
                      aria-label={c.phones.length > 1
                        ? `Call ${c.name} at ${formatPhone(p)}`
                        : `Call ${c.name}`}
                    >
                      <Glyph name="phone" size={17} />
                      {callLabel(p, c.phones.length)}
                    </a>
                  {/each}
                  {#if c.email}
                    <a class="action" href="mailto:{c.email}" aria-label="Email {c.name}">
                      <Glyph name="mail" size={17} /> Email
                    </a>
                  {/if}
                  {#if c.website}
                    <a
                      class="action"
                      href={c.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Website of {c.name} (opens in a new tab)"
                    >
                      <Glyph name="openExternal" size={17} /> Website
                    </a>
                  {/if}
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}

  <p class={['toast', { shown: status !== '' }]} role="status">{status}</p>
</div>

<style>
  .contacts {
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

  /* Base filter: one row of chips that scrolls sideways when there are many bases. */
  .bases {
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(var(--space-4) * -1);
    padding: 2px var(--space-4);
    overflow-x: auto;
    scrollbar-width: none;
  }

  .bases::-webkit-scrollbar {
    display: none;
  }

  .chip {
    flex: none;
    min-height: 36px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-subhead);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    transition:
      background-color var(--dur-state) var(--ease-out),
      color var(--dur-state) var(--ease-out);
  }

  .chip[aria-pressed='true'] {
    background: var(--tint);
    color: var(--on-tint, #fff);
  }

  .chip:focus-visible,
  .action:focus-visible,
  .reset:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .group-title {
    margin: var(--space-3) var(--space-4) var(--space-2);
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .count {
    margin-left: var(--space-2);
    font-variant-numeric: tabular-nums;
    font-weight: 500;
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

  .contact {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 12px var(--space-4) 14px;
  }

  .who {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .name {
    flex: 1;
    min-width: 0;
    font-size: var(--fs-body);
    font-weight: 600;
    color: var(--ink);
  }

  .base {
    flex: none;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--field);
    color: var(--ink-2);
    font-size: var(--fs-footnote);
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  /* 40px touch area; the negative margin keeps the name row at its height. */
  .pin {
    flex: none;
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin: -10px -10px -10px 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
    transition: color var(--dur-state) var(--ease-out);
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

  .number {
    color: var(--ink-2);
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  .notes {
    margin: 0;
    color: var(--ink-2);
    font-size: var(--fs-subhead);
    line-height: 1.35;
  }

  .note-link {
    color: var(--tint);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 2px;
  }

  .note-link:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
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

  .number {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  /* The touch area is 40px; the margin keeps the row height of a plain line. */
  .copy {
    display: inline-grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin: -10px 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--tint);
    cursor: pointer;
  }

  .copy:active {
    background: var(--field);
  }

  .copy:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .action:active,
  .chip:active {
    filter: brightness(0.92);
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

  /* "Number copied": a short note above the bottom edge. */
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
    .chip,
    .toast {
      transition: none;
    }
  }
</style>
