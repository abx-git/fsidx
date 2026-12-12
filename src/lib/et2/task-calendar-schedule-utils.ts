import type { Et2EffortUnit } from '../../types/et2-tasks-bundle'
import { getEffortUnit } from './task-effort'

export const DEFAULT_DURATION_MS = 60 * 60 * 1000

export function effortToDurationMs(effort: number | undefined, unit: Et2EffortUnit | undefined): number {
  const e = effort ?? 0
  if (e <= 0) return DEFAULT_DURATION_MS
  const u = getEffortUnit(unit)
  switch (u) {
    case 'minutes':
      return e * 60 * 1000
    case 'workdays':
      return e * 8 * 60 * 60 * 1000
    case 'hours':
    default:
      return e * 60 * 60 * 1000
  }
}

export function addLocalDays(d: Date, days: number): Date {
  const x = new Date(d.getTime())
  x.setDate(x.getDate() + days)
  return x
}