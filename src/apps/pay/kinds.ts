import type { FlowNode } from '../../lib/flowchart'
import type { ResultKind } from '../../shell/flow-kinds'

/** The kinds of result, set with "class <ids> <kind>" in the chart file. */
export const KINDS = ['paid', 'part', 'nopay', 'keep', 'check'] as const
export type Kind = (typeof KINDS)[number]

/** The words shown above a result. */
export const KIND_LABEL: Record<Kind, string> = {
  paid: 'Pay protected',
  part: 'Partly paid',
  nopay: 'Not paid',
  keep: 'No change',
  check: 'Check the details',
}

/** The kind of a result node, or null when it has none. */
export function kindOf(node: FlowNode | undefined): Kind | null {
  for (const name of node?.classes ?? []) {
    if ((KINDS as readonly string[]).includes(name)) return name as Kind
  }
  return null
}

/** How each result looks in the flow chart. */
export const PAY_KINDS: Record<Kind, ResultKind> = {
  paid: { label: KIND_LABEL.paid, glyph: 'shield', color: '#2fb862' },
  part: { label: KIND_LABEL.part, glyph: 'info', color: '#e09400' },
  nopay: { label: KIND_LABEL.nopay, glyph: 'info', color: '#f0483d' },
  keep: { label: KIND_LABEL.keep, glyph: 'flag', color: 'var(--ink-2)' },
  check: { label: KIND_LABEL.check, glyph: 'info', color: 'var(--tint)' },
}
