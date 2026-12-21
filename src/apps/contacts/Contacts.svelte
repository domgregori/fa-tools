<script lang="ts" module>
  import committed from '../../../content/contacts/contacts.csv?raw'
  import { decode } from '../../lib/cipher'
  import { mapSecrets, readContacts, type Contact } from './csv'

  // Phone numbers, emails and links are decoded here, at run time, so the built files hold only
  // the encoded text (see src/lib/cipher.ts).
  const contacts: Contact[] = mapSecrets(readContacts(committed), decode)
  const bases = [...new Set(contacts.map((c) => c.base).filter(Boolean))].sort()

  /** "+1 (555) 010-0100" → "+15550100100" for a tel: link. */
  function telHref(phone: string): string {
    return 'tel:' + phone.replace(/[^\d+]/g, '')
  }
</script>

<script lang="ts">
  import Glyph from '../../shell/Glyph.svelte'
  import { readJSON, writeJSON } from '../../lib/storage'

  const BASE_KEY = 'contacts-base'

  let query = $state('')
  // The base filter is kept: most users look at their own base each time.
  const savedBase = readJSON<string>(BASE_KEY, '')
  let base = $state(bases.includes(savedBase) ? savedBase : '')

  function chooseBase(value: string) {
    base = value
    writeJSON(BASE_KEY, value)
  }

  const words = $derived(query.trim().toLowerCase().split(/\s+/).filter(Boolean))

  // A contact with no base is for everyone, so it shows with each base.
  const shown = $derived(
    contacts.filter((c) => {
      if (base && c.base && c.base !== base) return false
      const hay = `${c.name} ${c.group} ${c.base} ${c.notes}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }),
  )

  // Groups keep the order of the file (sorted by group when it was encoded).
  const groups = $derived(
    [...new Set(shown.map((c) => c.group))].map((title) => ({
      title,
      list: shown.filter((c) => c.group === title),
    })),
  )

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
              </div>
              {#if c.phone}
                <div class="number">
                  <span>{c.phone}</span>
                  <button
                    type="button"
                    class="copy"
                    aria-label="Copy the number of {c.name}"
                    onclick={() => copy(c.phone, 'Number')}
                  >
                    <Glyph name="copy" size={16} />
                  </button>
                </div>
              {/if}
              {#if c.notes}<p class="notes">{c.notes}</p>{/if}
              {#if c.phone || c.email || c.website}
                <div class="actions">
                  {#if c.phone}
                    <a class="action" href={telHref(c.phone)} aria-label="Call {c.name}">
                      <Glyph name="phone" size={17} /> Call
                    </a>
                  {/if}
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
    align-items: baseline;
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
