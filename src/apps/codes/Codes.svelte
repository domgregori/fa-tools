<script lang="ts">
  import { onMount } from 'svelte'
  import committed from '../../../content/codes/codes.csv?raw'
  import { cachedContent, fetchContent } from '../../lib/remote'
  import Glyph from '../../shell/Glyph.svelte'
  import { payTone, readCodes, searchCodes, type DecsCode } from './codes'

  /** The file on GitHub (src/lib/remote.ts). */
  const PATH = 'content/codes/codes.csv'
  const SOURCE = 'https://www.apfa.org/codes/'

  const valid = (text: string) => {
    try {
      return readCodes(text).length > 0
    } catch {
      return false
    }
  }

  // The newest copy at once (also offline), then the file from GitHub when online.
  let text = $state(cachedContent(PATH, committed))
  const codes = $derived(readCodes(text))
  onMount(() => {
    void fetchContent(PATH, committed, valid).then((t) => {
      if (t) text = t
    })
  })

  let query = $state('')
  let input = $state<HTMLInputElement>()
  const found = $derived(searchCodes(codes, query))
  const exact = $derived(found.exact)

  /** All codes by the group of the APFA table, for when the box is empty. */
  const groups = $derived.by(() => {
    const out: Array<[string, DecsCode[]]> = []
    for (const c of codes) {
      const name = c.group || 'Other DECS codes'
      const group = out.find(([n]) => n === name)
      if (group) group[1].push(c)
      else out.push([name, [c]])
    }
    return out
  })

  const PAY_WORD = { paid: 'Paid', unpaid: 'Unpaid', other: 'Pay', none: '' } as const

  /** The two tables, in the order they show on the card. */
  const SOURCES = [
    { id: 'decs', name: 'DECS code list' },
    { id: 'common', name: 'Table of common codes' },
  ] as const

  const ACTION: Record<string, string> = {
    Add: 'Add',
    Removal: 'Removal',
    Both: 'Add and removal',
    '': 'Add or removal not given',
  }

  /** "yes" in the table reads "Yes". */
  const dues = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

  function show(code: string) {
    query = code
    input?.blur()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /** One line for a code in a list: what it means. */
  const summary = (c: DecsCode) =>
    c.uses.map((u) => u.description).find(Boolean) ?? c.uses.map((u) => u.action).join(', ')
</script>

<div class="codes">
  <div class="search">
    <label class="what" for="code-input">Code</label>
    <div class="field">
      <input
        id="code-input"
        bind:this={input}
        bind:value={query}
        type="text"
        inputmode="text"
        autocapitalize="characters"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="search"
        placeholder="XI"
        aria-describedby="code-help"
      />
      <button
        type="button"
        class={['clear', { hidden: query === '' }]}
        aria-label="Clear the code"
        tabindex={query === '' ? -1 : 0}
        onclick={() => {
          query = ''
          input?.focus()
        }}
      >
        <Glyph name="clear" size={20} />
      </button>
    </div>
    <p class="help" id="code-help">
      Enter an add or removal code from your HI1, or a word such as “sick”.
    </p>
  </div>

  <div aria-live="polite">
    {#if exact}
      <article class="result" aria-labelledby="code-name">
        <header>
          <h2 id="code-name" class="code">{exact.code}</h2>
          {#if exact.group}<p class="group-name">{exact.group}</p>{/if}
        </header>
        {#each SOURCES as src (src.id)}
          {#if exact.uses.some((u) => u.source === src.id)}
            <h3 class="source-name">{src.name}</h3>
            {#each exact.uses.filter((u) => u.source === src.id) as u, i (i)}
              <section class="use" aria-label="{src.name}: {ACTION[u.action] ?? ACTION['']}">
                <p class={['action', u.action.toLowerCase()]}>
                  {#if u.action === 'Add'}<Glyph
                      name="addSquare"
                      size={16}
                    />{:else if u.action === 'Removal'}<Glyph name="arrowDown" size={16} />{/if}
                  {ACTION[u.action] ?? ACTION['']}
                </p>
                {#if u.description}<p class="desc">{u.description}</p>{/if}
                {#if u.pay}
                  <p class={['pay', payTone(u.pay)]}>
                    <span class="pay-word">{PAY_WORD[payTone(u.pay)]}</span>
                    {#if u.pay.replace(/^\*\s*/, '') !== PAY_WORD[payTone(u.pay)]}
                      <span class="pay-text">{u.pay.replace(/^\*\s*/, '')}</span>
                    {/if}
                  </p>
                {:else}
                  <p class="pay none">The table gives no pay.</p>
                {/if}
                {#if u.dues}<p class="dues">APFA dues obligation: {dues(u.dues)}</p>{/if}
                {#if u.note}<p class="note">{u.note}</p>{/if}
              </section>
            {/each}
          {/if}
        {/each}
      </article>
    {:else if query.trim() !== '' && found.more.length === 0}
      <p class="empty">No code “{query.trim()}” in the list.</p>
    {/if}
  </div>

  {#if found.more.length > 0}
    <h2 class="group-title" id="h-more">{found.exact ? 'Other matches' : 'Matches'}</h2>
    <ul class="group" aria-labelledby="h-more">
      {#each found.more as c (c.code)}
        <li>
          <button type="button" class="row" onclick={() => show(c.code)}>
            <span class="num">{c.code}</span>
            <span class="title">{summary(c)}</span>
            <Glyph name="chevronRight" size={16} />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if query.trim() === ''}
    {#each groups as [name, list], gi (name)}
      <h2 class="group-title" id="h-g{gi}">{name}</h2>
      <ul class="group" aria-labelledby="h-g{gi}">
        {#each list as c (c.code)}
          <li>
            <button type="button" class="row" onclick={() => show(c.code)}>
              <span class="num">{c.code}</span>
              <span class="title">{summary(c)}</span>
              <Glyph name="chevronRight" size={16} />
            </button>
          </li>
        {/each}
      </ul>
    {/each}
  {/if}

  <p class="source">
    Taken from <a href={SOURCE} target="_blank" rel="noopener noreferrer">apfa.org</a>.
  </p>
</div>

<style>
  .codes {
    display: flex;
    flex-direction: column;
    padding-bottom: var(--space-6);
  }

  .search {
    display: grid;
    /* minmax(0, 1fr): the input's own width cannot make the column wider than the screen. */
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    margin: 0 var(--space-4);
  }

  .what {
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .field {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  /* The one value to type: a large field, like the Pay Rate calculator. */
  input {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-title);
    font-weight: 700;
    letter-spacing: 0.04em;
    caret-color: var(--tint);
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.08);
  }

  input::placeholder {
    color: var(--ink-2);
    font-weight: 500;
    opacity: 0.6;
  }

  input:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .clear {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin: 0 -6px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
    transition: opacity var(--dur-state) var(--ease-out);
  }

  .clear.hidden {
    opacity: 0;
    pointer-events: none;
  }

  .clear:active {
    background: var(--field);
  }

  .clear:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .help {
    margin: 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  /* The answer: the code large, then one block for each use (add, removal). */
  .result {
    display: grid;
    gap: var(--space-3);
    margin: var(--space-5) var(--space-4) 0;
    padding: var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
  }

  .result header {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
  }

  .code {
    margin: 0;
    font-size: var(--fs-answer);
    font-weight: 800;
    letter-spacing: 0.02em;
    line-height: 1;
  }

  .group-name {
    margin: 0;
    font-size: var(--fs-subhead);
    font-weight: 600;
    color: var(--ink-2);
  }

  .source-name {
    margin: var(--space-2) 0 calc(var(--space-2) * -1);
    font-size: var(--fs-caption);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .use {
    display: grid;
    gap: 6px;
    padding-top: var(--space-3);
    border-top: 0.5px solid var(--separator);
  }

  .action {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    font-size: var(--fs-footnote);
    font-weight: 700;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    color: var(--ink-2);
  }

  .action.add {
    color: var(--tint);
  }

  .desc {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 600;
    line-height: 1.35;
  }

  /* Paid and unpaid as a coloured label, with the words of the table after it. */
  .pay {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px var(--space-2);
    margin: 0;
    font-size: var(--fs-subhead);
    color: var(--ink-2);
  }

  .pay-word {
    padding: 2px 9px;
    border-radius: 999px;
    font-size: var(--fs-footnote);
    font-weight: 700;
    color: #fff;
    background: var(--tone);
  }

  .pay.paid {
    --tone: #23a455;
  }

  .pay.unpaid {
    --tone: #e5352b;
  }

  .pay.other {
    --tone: #c27c00;
  }

  .pay.none {
    font-style: italic;
  }

  .dues,
  .note {
    margin: 0;
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .empty {
    margin: var(--space-5) var(--space-4) 0;
    color: var(--ink-2);
  }

  .group-title {
    margin: var(--space-6) var(--space-4) 6px;
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    text-transform: uppercase;
    letter-spacing: 0.02em;
  }

  .group {
    margin: 0;
    padding: 0;
    list-style: none;
    border-radius: var(--radius-group);
    background: var(--card);
    overflow: hidden;
  }

  .group li + li {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 44px;
    padding: 11px var(--space-4);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .row:active {
    background: var(--field);
  }

  .row:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .num {
    flex: none;
    min-width: 2.4em;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .title {
    flex: 1;
    min-width: 0;
    color: var(--ink-2);
    font-size: var(--fs-subhead);
  }

  .row :global(svg) {
    flex: none;
    color: var(--ink-2);
  }

  .source {
    margin: var(--space-5) var(--space-4) 0;
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }
</style>
