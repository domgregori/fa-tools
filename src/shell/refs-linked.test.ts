import { describe, expect, it } from 'vitest'

/**
 * Every "CBA x.y" a page shows is a link into the contract: in markup it is in <RefText text="…"/>
 * (which makes the links) or inside an <a>. This test finds a reference typed as plain text in
 * the markup of a .svelte file. Text from .ts files (tool notes) goes through RefText where it
 * is shown.
 */
const files = import.meta.glob('/src/**/*.svelte', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** The markup a reader sees: no script, style, comments, links, RefText or aria labels. */
function visibleMarkup(source: string): string {
  return source
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<a\b[\s\S]*?<\/a>/g, '')
    .replace(/<RefText\b[\s\S]*?\/>/g, '')
    .replace(/aria-label=("[^"]*"|\{[^}]*\})/g, '')
}

describe('contract references on the pages', () => {
  it('are links, not plain text', () => {
    const plain = Object.entries(files).flatMap(([path, source]) =>
      [...visibleMarkup(source).matchAll(/CBA \d+(\.[A-Z0-9]+)*/g)].map((m) => `${path}: ${m[0]}`),
    )
    expect(plain).toEqual([])
  })
})
