import type { FlowNode } from '../../lib/flowchart'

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
