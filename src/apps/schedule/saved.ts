/**
 * The last schedule pasted in Schedule, kept on this phone. Before it is saved, the hotel and
 * transport of each flight are taken out: the schedule of the month is enough for the screen,
 * and the places are looked up again when they are needed.
 */
import { readJSON, writeJSON } from '../../lib/storage'
import { forStorage, isSchedule, type Schedule } from './schedule'

export const SCHEDULE_KEY = 'schedule'

/** The saved schedule, or null when there is none or the saved value has a wrong shape. */
export function readSchedule(): Schedule | null {
  const v = readJSON<unknown>(SCHEDULE_KEY, null)
  return isSchedule(v) ? v : null
}

/** Save the schedule without hotel and transport, or take it away with null. */
export function writeSchedule(s: Schedule | null): void {
  writeJSON(SCHEDULE_KEY, s === null ? '' : forStorage(s))
}
