/**
 * The order of the cards on Apps: tool answers and pinned contract places, in one list that the
 * user arranges. A card has a key such as 'answer:dutyday' or 'pin:11.D.1.a'.
 */
import { readJSON, writeJSON } from './storage'

export const CARD_ORDER_KEY = 'card-order'

export function readCardOrder(): string[] {
  const order = readJSON<string[]>(CARD_ORDER_KEY, [])
  return Array.isArray(order) ? order.filter((k) => typeof k === 'string') : []
}

export function writeCardOrder(order: string[]): void {
  writeJSON(CARD_ORDER_KEY, order)
}

/**
 * The cards to show, in order. A card that is not in the saved order is new (a first answer
 * from a tool, an answer that shows again after Hide, a new pin): it goes on top, in the order
 * given. The others keep their saved places.
 */
export function orderCards(keys: string[], saved: string[]): string[] {
  const known = saved.filter((k) => keys.includes(k))
  const added = keys.filter((k) => !saved.includes(k))
  return [...added, ...known]
}

/** Moves a key one place up (-1) or down (+1). At the top or bottom nothing changes. */
export function moveKey(keys: string[], key: string, step: -1 | 1): string[] {
  const from = keys.indexOf(key)
  const to = from + step
  if (from < 0 || to < 0 || to >= keys.length) return keys
  const out = [...keys]
  ;[out[from], out[to]] = [out[to], out[from]]
  return out
}
