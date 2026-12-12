import type { Et2EffortUnit, Et2TaskStatus } from '../../types/et2-tasks-bundle'
import { isDateOnlyDue, parseIsoDate } from './task-datetime'
import { addLocalDays, effortToDurationMs } from './task-calendar-schedule-utils'
import { et2TaskStatusLabel } from './task-status-labels'
import { formatEffortDisplay } from './task-effort'
import { isTaskMarkedDone } from './task-tags'
import { normalizeTaskLink } from './task-link'

/** Google Calendar API event resource (subset used for insert). */
export interface GoogleCalendarEventPayload {
  summary: string
  description?: string
  source?: { url: string; title?: string }
  start: { date?: string; dateTime?: string; timeZone?: string }
  end: { date?: string; dateTime?: string; timeZone?: string }
  reminders?: {
    useDefault: boolean
    overrides?: { method: 'popup' | 'email'; minutes: number }[]
  }
  status?: 'confirmed' | 'cancelled' | 'tentative'
  transparency?: 'opaque' | 'transparent'
}

export interface MappedCalendarEvent {
  google: GoogleCalendarEventPayload
  /** Stable id for ICS UID */
  uid: string
  allDay: boolean
  skipped?: false
}

export type TaskCalendarSkipReason = 'cancelled' | 'no_schedulable_date'

export interface SkippedCalendarTask {
  skipped: true
  taskId: string
  reason: TaskCalendarSkipReason
}

export type TaskCalendarMapResult = MappedCalendarEvent | SkippedCalendarTask

export interface TaskCalendarSource {
  id: string
  title: string
  body?: string
  status?: Et2TaskStatus
  tags?: string[]
  dueDate?: string | null
  reminderDate?: string | null
  link?: string
  effort?: number
  effortUnit?: Et2EffortUnit
  /** Workspace-relative path for description (e.g. bundle or task ref). */
  fsidxPath?: string
}

export interface TaskCalendarMapOptions {
  /** Skip tasks with status cancelled (default true). */
  skipCancelled?: boolean
  /** Mark done tasks as cancelled calendar events (default true). */
  markDoneAsCancelled?: boolean
  /** When no due/reminder date, use `now` as start (after user confirmation). */
  allowWithoutDueDate?: boolean
  now?: Date
  timeZone?: string
  /** Subtree scheduling: precomputed slot. */
  scheduledStart?: Date
  scheduledEnd?: Date
  scheduledAllDay?: boolean
  /** Breadcrumb e.g. `Parent › Child` in description. */
  treePath?: string
  /** Extra notes (e.g. zero-effort siblings contained in this slot). */
  extraDescription?: string
}

function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** YYYY-MM-DD in local calendar of `d`. */
export function formatLocalDateOnly(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function pickStartDate(task: TaskCalendarSource, opts: TaskCalendarMapOptions): Date | null {
  if (opts.scheduledStart) return opts.scheduledStart
  const due = parseIsoDate(task.dueDate)
  if (due) return due
  const rem = parseIsoDate(task.reminderDate)
  if (rem) return rem
  if (opts.allowWithoutDueDate) {
    return opts.now ?? new Date()
  }
  return null
}

function reminderMinutesBefore(start: Date, reminderIso: string | null | undefined): number | null {
  const rem = parseIsoDate(reminderIso)
  if (!rem) return null
  const diffMs = start.getTime() - rem.getTime()
  if (diffMs <= 0) return null
  return Math.round(diffMs / 60_000)
}

function buildDescription(
  task: TaskCalendarSource,
  treePath?: string,
  extraDescription?: string,
): string {
  const lines: string[] = []
  if (treePath?.trim()) lines.push(`Teilbaum: ${treePath.trim()}`)
  const body = task.body?.trim()
  if (body) lines.push(body)
  const extra = extraDescription?.trim()
  if (extra) lines.push(`Enthalten: ${extra}`)
  const status = task.status ?? 'open'
  lines.push(`Status: ${et2TaskStatusLabel(status)}`)
  const effortLabel = formatEffortDisplay(task.effort, task.effortUnit)
  if (effortLabel) lines.push(`Aufwand: ${effortLabel}`)
  if (task.fsidxPath?.trim()) lines.push(`fsidx: ${task.fsidxPath.trim()}`)
  return lines.join('\n\n')
}

function sourceFromLink(link: string | undefined): GoogleCalendarEventPayload['source'] | undefined {
  const url = normalizeTaskLink(link ?? '')
  if (!url) return undefined
  return { url, title: 'Link' }
}

export function mapTaskToCalendarEvent(
  task: TaskCalendarSource,
  options: TaskCalendarMapOptions = {},
): TaskCalendarMapResult {
  const skipCancelled = options.skipCancelled !== false
  const markDoneAsCancelled = options.markDoneAsCancelled !== false
  const timeZone = options.timeZone ?? localTimeZone()

  if (skipCancelled && task.status === 'cancelled') {
    return { skipped: true, taskId: task.id, reason: 'cancelled' }
  }

  const start = pickStartDate(task, options)
  if (!start) {
    return { skipped: true, taskId: task.id, reason: 'no_schedulable_date' }
  }

  const done = isTaskMarkedDone({ tags: task.tags, status: task.status })
  const allDay =
    options.scheduledAllDay !== undefined
      ? options.scheduledAllDay
      : isDateOnlyDue(start)
  const endTimed =
    options.scheduledEnd ??
    new Date(start.getTime() + effortToDurationMs(task.effort, task.effortUnit))

  const summary =
    done && markDoneAsCancelled ? `[Erledigt] ${task.title || 'Aufgabe'}` : task.title || 'Aufgabe'

  const src = sourceFromLink(task.link)

  const startEnd: Pick<GoogleCalendarEventPayload, 'start' | 'end'> = allDay
    ? {
        start: { date: formatLocalDateOnly(start), timeZone },
        end: { date: formatLocalDateOnly(addLocalDays(start, 1)), timeZone },
      }
    : {
        start: { dateTime: start.toISOString(), timeZone },
        end: { dateTime: endTimed.toISOString(), timeZone },
      }

  const minutes = reminderMinutesBefore(start, task.reminderDate)
  const reminders =
    minutes !== null
      ? { useDefault: false as const, overrides: [{ method: 'popup' as const, minutes }] }
      : { useDefault: false as const, overrides: [] as { method: 'popup' | 'email'; minutes: number }[] }

  const google: GoogleCalendarEventPayload = {
    summary,
    description: buildDescription(task, options.treePath, options.extraDescription),
    status: done && markDoneAsCancelled ? 'cancelled' : 'confirmed',
    transparency: done ? 'transparent' : 'opaque',
    reminders,
    ...startEnd,
    ...(src ? { source: src } : {}),
  }

  const uid = task.fsidxPath
    ? `fsidx-${task.fsidxPath.replace(/[^a-zA-Z0-9@._-]+/g, '-')}-${task.id}@fsidx`
    : `fsidx-task-${task.id}@fsidx`

  return { google, uid, allDay, skipped: false }
}

export function mapTasksToCalendarEvents(
  tasks: TaskCalendarSource[],
  options: TaskCalendarMapOptions = {},
): { events: MappedCalendarEvent[]; skipped: SkippedCalendarTask[] } {
  const events: MappedCalendarEvent[] = []
  const skipped: SkippedCalendarTask[] = []
  for (const t of tasks) {
    const r = mapTaskToCalendarEvent(t, options)
    if ('skipped' in r && r.skipped) skipped.push(r)
    else events.push(r as MappedCalendarEvent)
  }
  return { events, skipped }
}