/**
 * The title and text of a pinned place, from the contract. A settings link carries only the
 * places, so Import uses this to make the pins again (src/shell/ImportPage.svelte).
 */
import { shorten } from '../../lib/pins'
import { sections } from './data'
import { resolveRef, textAt } from './format'

/** Null when the contract has no such section. */
export function placeFor(addr: string): { title: string; text: string } | null {
  const found = resolveRef(sections, addr)
  if (!found) return null
  return { title: found.section.title, text: shorten(textAt(found.section, addr)) }
}
