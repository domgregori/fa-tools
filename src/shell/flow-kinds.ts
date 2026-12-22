import type { GlyphName } from './glyphs'

/** How a kind of flow chart result looks: the words above it, its glyph and its colour. */
export interface ResultKind {
  label: string
  glyph: GlyphName
  color: string
}
