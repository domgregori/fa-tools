<script lang="ts">
  import { tick } from 'svelte'
  import Glyph from '../../shell/Glyph.svelte'
  import { EDITION, sections } from './data'
  import { flash } from '../../lib/flash'
  import { highlightParts, resolveRef, searchSections, textAt, TIMELINE_ID } from './format'
  import RefText from '../../shell/RefText.svelte'
  import { readJSON, writeJSON } from '../../lib/storage'
  import { isPinned, readPins, togglePin, unpin, writePins } from '../../lib/pins'
  import { addBookmark, readBookmarks, removeBookmark, writeBookmarks } from '../../lib/bookmarks'
  import Bookmarks from './Bookmarks.svelte'

  /** '' shows the list; a section id or paragraph address ('11', '11.F.1') opens that place. */
  let { param = '' }: { param?: string } = $props()

  const main = sections.filter((s) => !s.id.startsWith('L'))
  const numbered = main.filter((s) => s.id !== TIMELINE_ID)
  const timeline = main.find((s) => s.id === TIMELINE_ID)
  const letters = sections.filter((s) => s.id.startsWith('L'))

  let query = $state('')
  const searching = $derived(query.trim().length > 1)
  // Sections and Letters are searched apart, so Letter hits always show, under the sections.
  const LIMIT = 60
  const results = $derived(searching ? searchSections(main, query, LIMIT) : [])
  const letterResults = $derived(searching ? searchSections(letters, query, LIMIT) : [])
  // A section opened from the results marks the search words in its text, until the search is
  // cleared. The reader stays open between the list and a section, so the search stays too.
  const mark = $derived(searching ? query : '')

  // The Letters list is collapsed at first; the app remembers when it is open.
  const LETTERS_KEY = 'cba-letters-open'
  let lettersOpen = $state(readJSON(LETTERS_KEY, false))

  const target = $derived(param && param !== 'bookmarks' ? resolveRef(sections, param) : null)
  // Read again each time the list shows: a pin in a section adds a bookmark.
  const bookmarkCount = $derived(param === '' ? readBookmarks().length : 0)
  const section = $derived(target?.section ?? null)
  const index = $derived(section ? sections.indexOf(section) : -1)
  const prev = $derived(index > 0 ? sections[index - 1] : null)
  const next = $derived(index >= 0 && index < sections.length - 1 ? sections[index + 1] : null)

  function heading(id: string, title: string): string {
    if (id === TIMELINE_ID) return title
    return id.startsWith('L') ? `Letter ${id.slice(1)} · ${title}` : `Section ${id} · ${title}`
  }

  /** A paragraph whose address is the target, or inside it, is highlighted. */
  function inTarget(blockOwner: string, blockId: string | undefined): boolean {
    if (!target || target.id === section?.id) return false
    const own = blockId ?? blockOwner
    return own === target.id || own.startsWith(target.id + '.')
  }

  /**
   * Page anchors. A few addresses repeat in the contract (a list that starts again, such as the
   * two form lists in 30.A.4): the first keeps 'p-30.A.4.a', the next gets 'p-30.A.4.a-2'.
   */
  const anchors = $derived.by(() => {
    const seen: Record<string, number> = {}
    return (section?.blocks ?? []).map((b) => {
      if (!b.id) return undefined
      const n = (seen[b.id] ?? 0) + 1
      seen[b.id] = n
      return n === 1 ? `p-${b.id}` : `p-${b.id}-${n}`
    })
  })

  /** The address a block belongs to, for the position pill. */
  function addressOf(b: { id?: string; owner: string }): string {
    return b.id ?? (b.owner || section?.id || '')
  }

  // Position pill: the address of the paragraph at the top of the screen, for example 11.D.1.a.
  let body = $state<HTMLElement>()
  let titleEl = $state<HTMLElement>()
  let pill = $state<HTMLElement>()
  let position = $state('')
  let showPosition = $state(false)

  $effect(() => {
    if (!section || !body || !pill || !titleEl) return
    const bodyEl = body
    const pillEl = pill
    const title = titleEl
    let nodes: HTMLElement[] = []
    let frame = 0
    const update = () => {
      frame = 0
      const line = pillEl.getBoundingClientRect().bottom + 16
      showPosition = title.getBoundingClientRect().bottom < line
      if (nodes.length === 0)
        nodes = Array.from(bodyEl.querySelectorAll<HTMLElement>('[data-addr]'))
      // Binary search: the last block whose top is above the line.
      let lo = 0
      let hi = nodes.length - 1
      let found = -1
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        if (nodes[mid].getBoundingClientRect().top <= line) {
          found = mid
          lo = mid + 1
        } else hi = mid - 1
      }
      position = found >= 0 ? (nodes[found].dataset.addr ?? '') : (section?.id ?? '')
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    void tick().then(update)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  })

  // Pin the place the pill shows to Apps and to the bookmarks. A pinned place: unpin it from
  // both. (Unpinned on Apps, a place stays a bookmark; its pin here is then not filled.)
  let pins = $state(readPins())
  const pinned = $derived(isPinned(pins, position))

  function togglePinHere() {
    if (!section || !position) return
    const bookmarks = readBookmarks()
    if (isPinned(readPins(), position)) {
      pins = unpin(readPins(), position)
      writeBookmarks(removeBookmark(bookmarks, position))
    } else {
      const place = { addr: position, title: section.title, text: textAt(section, position) }
      pins = togglePin(readPins(), place)
      writeBookmarks(addBookmark(bookmarks, place))
    }
    writePins(pins)
  }

  // Back to the search results from a section. Straight from a result, go back in history, as
  // the phone's Back does. After links to other sections, open the list, so Back does not step
  // through each section. The list then goes to the place it had.
  /** The result that opened the section on the screen, or '' (another link, or the list). */
  let fromResult = ''
  let listScroll = 0
  $effect(() => {
    if (param !== fromResult) fromResult = ''
  })

  function backToResults() {
    if (fromResult && fromResult === param) history.back()
    else location.hash = '#/cba'
  }

  // The list keeps its place while it shows. The app scrolls to the top on each route change,
  // and that scroll event comes after the list closes, so the listener keeps the old place.
  $effect(() => {
    if (section) return
    const keep = () => (listScroll = window.scrollY)
    window.addEventListener('scroll', keep, { passive: true })
    return () => window.removeEventListener('scroll', keep)
  })

  // Back on the results: go to the same place. On a slow phone the list can be short for a few
  // frames, so try again until it gets there.
  let hadSection = false
  $effect(() => {
    const back = hadSection && !section
    hadSection = !!section
    if (!back || !searching || listScroll === 0) return
    const target = listScroll
    const until = performance.now() + 1000
    let frame = requestAnimationFrame(function go() {
      window.scrollTo(0, target)
      if (Math.abs(window.scrollY - target) > 1 && performance.now() < until)
        frame = requestAnimationFrame(go)
    })
    return () => cancelAnimationFrame(frame)
  })

  // Scroll the linked paragraph into view (under the sticky title bar).
  $effect(() => {
    const id = target?.id
    if (!id) return
    void tick().then(() => {
      const el = document.getElementById(`p-${id}`)
      if (el) el.scrollIntoView({ block: 'start' })
      else window.scrollTo(0, 0)
      // The linked paragraphs pulse once they are in view.
      document.querySelectorAll('.hit').forEach((hit) => flash(hit))
    })
  })
</script>

{#if param === 'bookmarks'}
  <Bookmarks />
{:else if !section}
  <div class="list">
    <label class="search">
      <span class="visually-hidden">Search the contract</span>
      <Glyph name="search" size={20} />
      <input
        type="search"
        bind:value={query}
        placeholder="Search the contract"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck="false"
        enterkeyhint="search"
      />
    </label>

    {#if searching}
      {#if results.length === 0 && letterResults.length === 0}
        <p class="empty">No paragraph matches “{query.trim()}”.</p>
      {:else}
        {#each [{ title: 'Contract', id: 'r-cba', list: results }, { title: 'Letters of Agreement', id: 'r-loa', list: letterResults }] as group (group.id)}
          {#if group.list.length > 0}
            <h2 class="group-title" id={group.id}>
              {group.title}<span class="count">
                {group.list.length === LIMIT ? `${LIMIT}+` : group.list.length}
              </span>
            </h2>
            <ul class="group" aria-labelledby={group.id}>
              {#each group.list as r (r.section.id + r.id + r.snippet)}
                <li>
                  <a class="row result" href="#/cba/{r.id}" onclick={() => (fromResult = r.id)}>
                    <span class="where">CBA {r.id} · {r.section.title}</span>
                    <!-- prettier-ignore -->
                    <span class="snippet">{#each highlightParts(r.snippet, query) as p, i (i)}{#if p.hit}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}</span>
                  </a>
                </li>
              {/each}
            </ul>
            {#if group.list.length === LIMIT}<p class="note">
                Showing the first {LIMIT}. Add a word to narrow it.
              </p>{/if}
          {/if}
        {/each}
      {/if}
    {:else}
      <p class="edition">
        {EDITION}.
      </p>
      <ul class="group">
        <li>
          <a class="row nav" href="#/cba/bookmarks">
            <span class="num" aria-hidden="true"><Glyph name="bookmark" size={18} /></span>
            <span class="title">Bookmarks</span>
            {#if bookmarkCount > 0}<span class="count-badge">{bookmarkCount}</span>{/if}
            <Glyph name="chevronRight" size={16} />
          </a>
        </li>
      </ul>
      <h2 class="group-title">Sections</h2>
      <ul class="group">
        {#each numbered as s (s.id)}
          <li>
            <a class="row nav" href="#/cba/{s.id}">
              <span class="num">{s.id}</span><span class="title">{s.title}</span>
              <Glyph name="chevronRight" size={16} />
            </a>
          </li>
        {/each}
      </ul>
      {#if timeline}
        <h2 class="group-title">Implementation</h2>
        <ul class="group">
          <li>
            <a class="row nav" href="#/cba/{timeline.id}">
              <span class="num" aria-hidden="true"><Glyph name="clock" size={18} /></span>
              <span class="title">{timeline.title}</span>
              <Glyph name="chevronRight" size={16} />
            </a>
          </li>
        </ul>
      {/if}
      <details
        class="letters"
        open={lettersOpen}
        ontoggle={(e) => {
          lettersOpen = e.currentTarget.open
          writeJSON(LETTERS_KEY, lettersOpen)
        }}
      >
        <summary class="group-title">
          Letters of Agreement<span class="count">{letters.length}</span>
          <Glyph name="chevronRight" size={14} />
        </summary>
        <ul class="group">
          {#each letters as s (s.id)}
            <li>
              <a class="row nav" href="#/cba/{s.id}">
                <span class="num">{s.id}</span><span class="title">{s.title}</span>
                <Glyph name="chevronRight" size={16} />
              </a>
            </li>
          {/each}
        </ul>
      </details>
    {/if}
  </div>
{:else}
  <article class="section" aria-labelledby="sec-title">
    <!-- Where you are while you scroll. The place is not announced: it changes on every scroll
         step. The pin button is, with the place in its name. -->
    <div class="pos-track">
      <span class={['pos', { shown: showPosition, back: !!mark }]} bind:this={pill}>
        {#if mark}
          <button
            type="button"
            class="pos-back"
            aria-label="Back to search results"
            onclick={backToResults}
          >
            <Glyph name="chevronLeft" size={18} />
          </button>
        {/if}
        <span class="pos-text" aria-hidden="true">
          {#if section.id === TIMELINE_ID}
            <span class="pos-addr">{position.replace(/^IT\.?/, '') || 'Timeline'}</span>
          {:else}
            <span class="pos-addr">CBA {position}</span>
          {/if}
          <span class="pos-name">{section.title}</span>
        </span>
        <button
          type="button"
          class={['pos-pin', { on: pinned }]}
          aria-pressed={pinned}
          aria-label={section.id === TIMELINE_ID
            ? 'Pin this part of the timeline to Apps and Bookmarks'
            : `Pin CBA ${position} to Apps and Bookmarks`}
          onclick={togglePinHere}
        >
          <Glyph name="pin" size={16} filled={pinned} />
        </button>
      </span>
    </div>
    {#if mark}
      <a
        class="all"
        href="#/cba"
        onclick={(e) => {
          e.preventDefault()
          backToResults()
        }}
      >
        <Glyph name="chevronLeft" size={18} /> Search results
      </a>
    {:else}
      <a class="all" href="#/cba"><Glyph name="chevronLeft" size={18} /> All sections</a>
    {/if}
    <h2 id="sec-title" class="sec-title" bind:this={titleEl}>
      {heading(section.id, section.title)}
    </h2>
    <p class="meta">Updated {section.updated} · {section.source}</p>
    {#if mark}
      <p class="marking">
        <span class="marking-text">Search words marked: <mark>{query.trim()}</mark></span>
        <button type="button" class="marking-clear" onclick={() => (query = '')}>Clear</button>
      </p>
    {/if}
    {#if section.changes.length > 0}
      <ul class="changes" aria-label="Changes to this section">
        {#each section.changes as c (c)}<li>{c}</li>{/each}
      </ul>
    {/if}

    <div class="body" bind:this={body}>
      {#each section.blocks as b, i (i)}
        {#if b.kind === 'para'}
          <p
            id={anchors[i]}
            data-addr={addressOf(b)}
            class={[
              'para',
              `l${Math.min(b.level, 4)}`,
              { hit: inTarget(b.owner, b.id), top: b.level === 1 && b.id },
            ]}
          >
            {#if b.label}<span class="label">{b.label}.</span>{/if}
            <RefText text={b.text} {mark} />
          </p>
        {:else if b.kind === 'table'}
          <div
            class={['scroll', `l${Math.min(b.level, 4)}`, { hit: inTarget(b.owner, undefined) }]}
            data-addr={addressOf(b)}
          >
            <table class={{ stack: (b.rows ?? []).some((r) => r.some((c) => c.length > 24)) }}>
              <thead>
                <tr>
                  {#each b.header ?? [] as h, j (j)}<th scope="col">{h}</th>{/each}
                </tr>
              </thead>
              <tbody>
                {#each b.rows ?? [] as row, r (r)}
                  <tr>
                    {#each row as cell, j (j)}<td
                        class={{ long: cell.length > 24 }}
                        data-label={b.header?.[j] ?? ''}
                      >
                        <span><RefText text={cell} {mark} /></span>
                      </td>{/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <!-- prettier-ignore -->
          <pre
            class={['scroll', 'pre', { hit: inTarget(b.owner, undefined) }]}
            data-addr={addressOf(b)}>{#each highlightParts(b.text, mark) as p, j (j)}{#if p.hit}<mark>{p.text}</mark>{:else}{p.text}{/if}{/each}</pre>
        {/if}
      {/each}
    </div>

    <nav class="pager" aria-label="Other sections">
      {#if prev}<a class="page prev" href="#/cba/{prev.id}">
          <Glyph name="chevronLeft" size={18} /><span>{prev.id} · {prev.title}</span>
        </a>{/if}
      {#if next}<a class="page next" href="#/cba/{next.id}">
          <span>{next.id} · {next.title}</span><Glyph name="chevronRight" size={18} />
        </a>{/if}
    </nav>
  </article>
{/if}

<style>
  /* One column, never wider than the screen, also at the largest text size. */
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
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

  .edition,
  .note,
  .empty {
    margin: 0 var(--space-1);
    font-size: var(--fs-footnote);
    line-height: 1.4;
    color: var(--ink-2);
  }

  .empty {
    padding: var(--space-5) 0;
    font-size: var(--fs-subhead);
    text-align: center;
  }

  .count {
    margin-left: var(--space-2);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }

  .letters {
    display: grid;
    gap: var(--space-4);
  }

  /* The summary is the group title, with a 44px tap row and a turning chevron. */
  .letters summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    margin-bottom: 0;
    list-style: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .letters summary::-webkit-details-marker {
    display: none;
  }

  .letters summary :global(svg) {
    margin-left: auto;
    transition: transform var(--dur-state) var(--ease-out);
  }

  .letters[open] summary :global(svg) {
    transform: rotate(90deg);
  }

  .letters summary:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
    border-radius: 8px;
  }

  @media (prefers-reduced-motion: reduce) {
    .letters summary :global(svg) {
      transition: none;
    }
  }

  .group-title {
    margin: var(--space-3) var(--space-4) calc(var(--space-2) * -1);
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

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 44px;
    padding: 11px var(--space-4);
    color: var(--ink);
    text-decoration: none;
  }

  .row:active {
    background: var(--field);
  }

  .nav .num {
    flex: none;
    min-width: 2.2em;
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .nav .title {
    flex: 1;
  }

  .count-badge {
    color: var(--ink-2);
    font-variant-numeric: tabular-nums;
  }

  .nav :global(svg) {
    flex: none;
    color: var(--ink-2);
  }

  .result {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .where {
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--tint);
  }

  .snippet {
    font-size: var(--fs-subhead);
    line-height: 1.35;
  }

  /* The search words in a result: a soft marker, as in the phone's own search. */
  .snippet mark,
  .pre mark {
    padding: 0 1px;
    border-radius: 3px;
    background: color-mix(in srgb, #ffd60a 45%, transparent);
    color: inherit;
  }

  /* The search that marks words in this section, and the way to stop it. */
  .marking {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin: 0;
    color: var(--ink-2);
    font-size: var(--fs-subhead);
  }

  .marking-text {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .marking mark {
    padding: 0 2px;
    border-radius: 3px;
    background: color-mix(in srgb, #ffd60a 45%, transparent);
    color: var(--ink);
  }

  .marking-clear {
    flex: none;
    min-height: 44px;
    padding: 0 var(--space-2);
    border: 0;
    background: none;
    color: var(--tint);
    font: inherit;
    cursor: pointer;
  }

  .marking-clear:active {
    color: var(--tint-press);
  }

  /* Section page: a reading view, calm and long-form. */
  .all {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-height: 44px;
    margin-left: -4px;
    color: var(--tint);
    text-decoration: none;
  }

  /* Zero-height sticky track: the pill floats under the title bar and takes no space. */
  .pos-track {
    position: sticky;
    top: calc(var(--safe-top) + 52px);
    z-index: 6;
    height: 0;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    pointer-events: none;
  }

  /* Soft butter yellow and solid, so it stands apart from the paragraphs that scroll under it. */
  .pos {
    display: flex;
    align-items: center;
    gap: 2px;
    max-width: calc(100% - var(--space-4) * 2);
    margin-top: var(--space-2);
    padding: 0 4px 0 14px;
    border-radius: 999px;
    background: var(--pos-bg);
    box-shadow:
      0 0 0 1px var(--pos-edge),
      0 3px 10px rgb(0 0 0 / 0.18);
    color: var(--pos-ink);
    font-size: var(--fs-footnote);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-4px);
    transition:
      opacity 160ms var(--ease-out),
      transform 160ms var(--ease-out),
      visibility 0s linear 160ms;
  }

  /* Hidden, the pill cannot be tapped or reached with Tab. */
  .pos.shown {
    opacity: 1;
    visibility: visible;
    transform: none;
    pointer-events: auto;
    transition-delay: 0s;
  }

  .pos-text {
    display: flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
    padding: 6px 0;
  }

  /* 36px round button; the pill stays slim around it. */
  .pos-pin {
    flex: none;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    margin: -4px 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
    transition: color var(--dur-state) var(--ease-out);
  }

  .pos-pin {
    color: color-mix(in srgb, var(--pos-ink) 75%, transparent);
  }

  .pos-pin.on {
    color: var(--pos-ink);
  }

  .pos-pin:active,
  .pos-back:active {
    background: color-mix(in srgb, var(--pos-ink) 14%, transparent);
  }

  /* With a search: a back arrow at the left returns to the results. */
  .pos.back {
    padding-left: 0;
  }

  .pos-back {
    flex: none;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    margin: -4px 2px -4px 0;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--pos-ink);
    cursor: pointer;
  }

  .pos-back:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .pos-pin:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }

  .pos-addr {
    flex: none;
  }

  /* The section name gives way first on a narrow screen. */
  .pos-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--pos-name);
    font-weight: 500;
  }

  .pos-name::before {
    content: '· ';
    color: color-mix(in srgb, var(--pos-name) 60%, transparent);
  }

  .sec-title {
    font-size: var(--fs-title);
    font-weight: 700;
    line-height: 1.2;
    text-wrap: balance;
  }

  .meta {
    margin-top: var(--space-1);
    font-size: var(--fs-footnote);
    color: var(--ink-2);
  }

  .changes {
    margin: var(--space-3) 0 0;
    padding: var(--space-3) var(--space-4) var(--space-3) var(--space-6);
    border-radius: var(--radius-group);
    background: var(--field);
    font-size: var(--fs-footnote);
    line-height: 1.4;
  }

  .body {
    margin-top: var(--space-4);
    max-width: 68ch;
  }

  .para {
    margin: 0 0 var(--space-3);
    font-size: var(--fs-body);
    line-height: 1.5;
    /* Below the title bar and the position pill. */
    scroll-margin-top: calc(var(--safe-top) + 52px + 48px);
    border-radius: 8px;
    transition: background-color 1.2s var(--ease-out);
  }

  .para.top {
    margin-top: var(--space-5);
    font-weight: 600;
  }

  .l2 {
    padding-left: 12px;
  }
  .l3 {
    padding-left: 24px;
  }
  .l4 {
    padding-left: 36px;
  }

  .label {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .hit {
    background: color-mix(in srgb, var(--tint) 14%, transparent);
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--tint) 14%, transparent);
  }

  .scroll {
    margin: 0 0 var(--space-3);
    overflow-x: auto;
    border-radius: var(--radius-group);
    /* Scroll shadows: a soft edge shows on the side with more columns. */
    background:
      linear-gradient(to right, var(--card) 40%, transparent) left / 32px 100% no-repeat local,
      linear-gradient(to left, var(--card) 40%, transparent) right / 32px 100% no-repeat local,
      radial-gradient(farthest-side at 0 50%, rgb(0 0 0 / 0.16), transparent) left / 12px 100%
        no-repeat scroll,
      radial-gradient(farthest-side at 100% 50%, rgb(0 0 0 / 0.16), transparent) right / 12px 100%
        no-repeat scroll,
      var(--card);
  }

  table {
    border-collapse: collapse;
    min-width: 100%;
    font-size: var(--fs-subhead);
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 8px 12px;
    text-align: left;
    vertical-align: top;
    white-space: nowrap;
  }

  /* Long cells (the 14.D segment rules) wrap instead of making the table very wide. */
  td.long {
    min-width: 14em;
    white-space: normal;
  }

  /* Phone: a table with long text cells shows each row as a card of label and value pairs. */
  @media (max-width: 600px) {
    table.stack thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }

    table.stack,
    table.stack tbody,
    table.stack tr,
    table.stack td {
      display: block;
      min-width: 0;
    }

    table.stack tr {
      padding: var(--space-2) 0;
    }

    table.stack td {
      display: grid;
      grid-template-columns: 9.5em 1fr;
      gap: var(--space-3);
      padding: 4px 12px;
      white-space: normal;
    }

    table.stack td::before {
      content: attr(data-label);
      font-size: var(--fs-footnote);
      font-weight: 600;
      color: var(--ink-2);
    }

    /* The first cell names the row. */
    table.stack td:first-child {
      display: block;
      font-weight: 700;
    }

    table.stack td:first-child::before {
      content: none;
    }
  }

  th {
    font-size: var(--fs-footnote);
    font-weight: 600;
    color: var(--ink-2);
    white-space: normal;
  }

  tbody tr {
    box-shadow: 0 -0.5px 0 var(--separator);
  }

  .pre {
    padding: var(--space-3);
    font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
    font-size: 0.75rem;
    line-height: 1.45;
  }

  .pager {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-6);
  }

  .page {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: 48px;
    padding: 10px var(--space-4);
    border-radius: var(--radius-group);
    background: var(--card);
    color: var(--tint);
    font-size: var(--fs-subhead);
    text-decoration: none;
  }

  .page.next {
    justify-content: flex-end;
    text-align: right;
  }
</style>
