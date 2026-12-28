/**
 * The last HI1 or HSS, kept on this phone so HI1 Reader opens with it. Before it is saved, the
 * personal lines are taken out: phone numbers, the name and employee number of the HI1, and the
 * crew names and employee numbers of the HSS. The parsers do not show these lines anyway.
 */
import { readJSON, writeJSON } from '../../lib/storage'

export const SAVED_KEY = 'hi1-text'

const PHONE = /\b\d{3}-\d{3}-\d{4}\b/
/** The HI1 name line: "NAME  10000 100000 DFW  1234-" (seniority, employee number, base, line). */
const PERSON = /^.*?\b\d{4,6}\s+\d{4,7}\s+([A-Z]{3})\b(.*)$/
/** An HSS crew line: "FA7 NAME  EMP NBR 100000 ...". */
const CREW = /^(FA\d+)\b/

/** The text with the personal lines taken out. The parsers read it the same way. */
export function withoutPersonal(text: string): string {
  return text
    .split(/\r?\n/)
    .flatMap((line) => {
      if (PHONE.test(line)) return []
      const crew = CREW.exec(line)
      if (crew || line.includes('EMP NBR')) return crew ? [crew[1]] : []
      const person = PERSON.exec(line)
      // Keep the base and the line award for the parser, with zeros for the numbers.
      if (person) return [`0000 0000 ${person[1]}${person[2]}`]
      return [line]
    })
    .join('\n')
}

export function readSaved(): string {
  const v = readJSON<unknown>(SAVED_KEY, '')
  return typeof v === 'string' ? v : ''
}

export function writeSaved(text: string): void {
  writeJSON(SAVED_KEY, text.trim() === '' ? '' : withoutPersonal(text))
}
