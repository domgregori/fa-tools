import type { ResultKind } from '../../shell/flow-kinds'

/** The kinds of result in the HBR and Double Ups chart ("class <ids> <kind>"). */
export const HBR_KINDS: Record<string, ResultKind> = {
  rest: { label: 'Home base rest', glyph: 'clock', color: 'var(--tint)' },
  pickup: { label: 'Pick up a trip', glyph: 'flag', color: '#2fb862' },
  waive: { label: 'If you waive', glyph: 'info', color: '#e09400' },
  limit: { label: 'Double up limits', glyph: 'clock', color: 'var(--tint)' },
  ve: { label: 'Voluntary extension', glyph: 'info', color: '#9a48c9' },
}
