import { parseSection, sectionOrder, type CbaSection } from './format'

/**
 * Every contract file in content/cba, as text. Only the reader imports this module, so the
 * contract loads when the reader first opens (it is still in the offline cache).
 */
const files = import.meta.glob(['/content/cba/[0-9L]*.md', '/content/cba/IT-*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** All sections, the Implementation Timeline, then the Letters of Agreement, in that order. */
export const sections: CbaSection[] = Object.values(files)
  .map((text) => parseSection(text))
  .sort((a, b) => sectionOrder(a.id) - sectionOrder(b.id))

/** The edition the text comes from (shown in the reader). */
export const EDITION = '2024 AA–APFA Collective Bargaining Agreement (12/17/2024)'
