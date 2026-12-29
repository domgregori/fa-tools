import { describe, expect, it } from 'vitest'
import cba from '../../../content/cba/25-leaves-of-absence-approved-time-off.md?raw'
import {
  daysNotCounted,
  daysOut,
  isLeaveMonths,
  leaveMonths,
  longevityStart,
  type Leave,
} from './graduation'
import { yearOfService } from './rates'

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day)
const leave = (kind: Leave['kind'], start: Date, end: Date): Leave => ({ kind, start, end })

describe('unpaid leave months', () => {
  it('moves the graduation date later by the months', () => {
    expect(longevityStart(d(2020, 6, 1), 0)).toEqual(d(2020, 6, 1))
    expect(longevityStart(d(2020, 6, 1), 7)).toEqual(d(2021, 1, 1))
    expect(longevityStart(d(2020, 1, 31), 1)).toEqual(d(2020, 2, 29))
    expect(longevityStart(d(2020, 11, 15), 14)).toEqual(d(2022, 1, 15))
  })

  it('gives a later pay year: 7 months move a Jun 2020 graduate back one year in Dec 2026', () => {
    const today = d(2026, 12, 28)
    expect(yearOfService(d(2020, 6, 1), today)).toBe(7)
    expect(yearOfService(longevityStart(d(2020, 6, 1), 7), today)).toBe(6)
  })

  it('counts the first 30 days of a Personal or Medical leave, and all of a VLOA or FMLA', () => {
    const eight = leave('thirty', d(2024, 1, 1), d(2024, 8, 31))
    expect(daysOut(eight)).toBe(244)
    expect(daysNotCounted(eight)).toBe(214)
    expect(leaveMonths([eight])).toBe(7)
    expect(daysNotCounted(leave('thirty', d(2024, 3, 1), d(2024, 3, 30)))).toBe(0)
    expect(daysNotCounted(leave('thirty', d(2024, 3, 1), d(2024, 3, 31)))).toBe(1)
    expect(daysNotCounted(leave('all', d(2024, 1, 1), d(2024, 12, 31)))).toBe(0)
  })

  it('takes the 30 days off each leave, then adds them, to the nearest month', () => {
    const a = leave('thirty', d(2022, 1, 1), d(2022, 3, 1)) // 60 days out, 30 do not count
    const b = leave('thirty', d(2023, 5, 1), d(2023, 6, 29)) // 60 days out, 30 do not count
    expect(leaveMonths([a, b])).toBe(2)
    expect(leaveMonths([a])).toBe(1)
    expect(leaveMonths([])).toBe(0)
  })

  it('saves only whole months from 0 to 240', () => {
    expect(isLeaveMonths(0)).toBe(true)
    expect(isLeaveMonths(240)).toBe(true)
    expect(isLeaveMonths(241)).toBe(false)
    expect(isLeaveMonths(1.5)).toBe(false)
    expect(isLeaveMonths('3')).toBe(false)
  })

  it('follows the chart of CBA 25.O: "Yes (30 days)" for Personal leave', () => {
    expect(cba).toContain('UNPAID LEAVES OF ABSENCE CHART')
    expect(cba).toMatch(/Personal\s+Yes \(30/)
    expect(cba).toContain(
      'A VLOA shall be unpaid but the Flight Attendant shall be treated as if on active status for all purposes.',
    )
  })
})
