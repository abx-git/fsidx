import type { Et2TaskSummary } from '../../types/et2-task'
import type { TaskCalendarSource, TaskCalendarMapOptions } from './task-calendar-map'
import { mapTaskToCalendarEvent, mapTasksToCalendarEvents } from './task-calendar-map'
import {
  formatSubtreeScheduleWarnings,
  mapSubtreeToCalendarEvents,
  type SubtreeScheduleWarning,
  type TaskCalendarSubtreeNode,
} from './task-calendar-subtree'
import { downloadMappedEventsAsIcs, downloadSingleTaskAsIcs, downloadTasksAsIcs } from './task-to-ics'
import {
  defaultCalendarId,
  insertGoogleCalendarEvent,
  listGoogleCalendars,
  type GoogleCalendarListEntry,
} from './google-calendar-events'
import { hasGoogleCalendarSession, isGoogleCalendarConfigured } from './google-calendar-config'
import { ensureGoogleCalendarAccessToken } from './google-calendar-oauth'
import { makeBundledTaskRef } from './paths'

export function taskSummaryToCalendarSource(
  task: Et2TaskSummary,
  tskPath?: string,
): TaskCalendarSource {
  const bundle = task.bundlePath ?? tskPath
  const fsidxPath = bundle ? makeBundledTaskRef(bundle, task.taskId) : task.relativePath
  return {
    id: task.taskId,
    title: task.title,
    body: task.body,
    status: task.status,
    tags: task.tags,
    dueDate: task.dueDate,
    reminderDate: task.reminderDate,
    link: task.link,
    effort: task.effort,
    effortUnit: task.effortUnit,
    fsidxPath,
  }
}

export function summariesToSubtreeNodes(
  tasks: Et2TaskSummary[],
  tskPath: string,
): TaskCalendarSubtreeNode[] {
  return tasks.map((task) => ({
    ...taskSummaryToCalendarSource(task, tskPath),
    parentId: task.parentId ?? null,
    order: task.order,
  }))
}

export function editorFieldsToCalendarSource(
  taskId: string,
  fields: {
    title: string
    body: string
    status: TaskCalendarSource['status']
    tags: string[]
    dueDate: string | null
    reminderDate: string | null
    link: string
    effort: number
    effortUnit: TaskCalendarSource['effortUnit']
  },
  tskPath: string,
): TaskCalendarSource {
  return {
    id: taskId,
    title: fields.title,
    body: fields.body,
    status: fields.status,
    tags: fields.tags,
    dueDate: fields.dueDate,
    reminderDate: fields.reminderDate,
    link: fields.link,
    effort: fields.effort,
    effortUnit: fields.effortUnit,
    fsidxPath: makeBundledTaskRef(tskPath, taskId),
  }
}

export function taskHasSchedulableDate(task: Pick<TaskCalendarSource, 'dueDate' | 'reminderDate'>): boolean {
  return Boolean(task.dueDate?.trim() || task.reminderDate?.trim())
}

export type CalendarExportTarget = 'google' | 'ics'

export function canUseGoogleCalendarExport(): boolean {
  return isGoogleCalendarConfigured()
}

export function isGoogleCalendarSignedIn(): boolean {
  return canUseGoogleCalendarExport() && hasGoogleCalendarSession()
}

export async function loadWritableCalendars(): Promise<GoogleCalendarListEntry[]> {
  await ensureGoogleCalendarAccessToken()
  return listGoogleCalendars()
}

export async function exportTasksToGoogleCalendar(
  tasks: TaskCalendarSource[],
  calendarId: string,
  options: TaskCalendarMapOptions = {},
): Promise<{ created: number; skipped: number; links: string[] }> {
  const { events, skipped } = mapTasksToCalendarEvents(tasks, options)
  const links: string[] = []
  for (const ev of events) {
    const created = await insertGoogleCalendarEvent(calendarId, ev.google)
    if (created.htmlLink) links.push(created.htmlLink)
  }
  return { created: events.length, skipped: skipped.length, links }
}

export async function exportSingleTaskCalendar(
  task: TaskCalendarSource,
  target: CalendarExportTarget,
  options: TaskCalendarMapOptions & {
    calendarId?: string
    fileName?: string
    exportSubtree?: boolean
    subtreeTasks?: TaskCalendarSubtreeNode[]
    subtreeRootId?: string
  },
): Promise<{
  ok: boolean
  message?: string
  htmlLink?: string
  created?: number
  scheduleWarnings?: SubtreeScheduleWarning[]
}> {
  const mapOpts = { ...options }
  const useSubtree =
    options.exportSubtree &&
    options.subtreeRootId &&
    options.subtreeTasks &&
    options.subtreeTasks.length > 0

  if (useSubtree) {
    const subtreeOpts: TaskCalendarMapOptions = {
      ...mapOpts,
      allowWithoutDueDate: true,
    }
    const { events, skipped, warnings } = mapSubtreeToCalendarEvents(
      options.subtreeRootId!,
      options.subtreeTasks!,
      subtreeOpts,
    )
    const scheduleWarningText = formatSubtreeScheduleWarnings(warnings)
    if (events.length === 0) {
      return {
        ok: false,
        message:
          scheduleWarningText ||
          (skipped.some((s) => s.reason === 'no_schedulable_date')
            ? 'Kein planbares Datum im Teilbaum.'
            : 'Keine exportierbaren Aufgaben im Teilbaum.'),
        scheduleWarnings: warnings,
      }
    }
    if (target === 'ics') {
      const name = options.fileName ?? `fsidx-${task.id}-teilbaum.ics`
      downloadMappedEventsAsIcs(events, name)
      return {
        ok: true,
        created: events.length,
        scheduleWarnings: warnings,
        message: scheduleWarningText || undefined,
      }
    }
    const calendars = await loadWritableCalendars()
    const calId = options.calendarId ?? defaultCalendarId(calendars)
    const links: string[] = []
    for (const ev of events) {
      const created = await insertGoogleCalendarEvent(calId, ev.google)
      if (created.htmlLink) links.push(created.htmlLink)
    }
    return {
      ok: true,
      htmlLink: links[0],
      created: events.length,
      scheduleWarnings: warnings,
      message: scheduleWarningText || undefined,
    }
  }

  const r = mapTaskToCalendarEvent(task, mapOpts)
  if ('skipped' in r && r.skipped) {
    if (r.reason === 'cancelled') {
      return { ok: false, message: 'Abgebrochene Aufgaben werden nicht exportiert.' }
    }
    return { ok: false, message: 'Kein Fälligkeits- oder Erinnerungsdatum gesetzt.' }
  }

  if (target === 'ics') {
    const name = options.fileName ?? `fsidx-${task.id}.ics`
    downloadSingleTaskAsIcs(task, name, mapOpts)
    return { ok: true, created: 1 }
  }

  const calendars = await loadWritableCalendars()
  const calId = options.calendarId ?? defaultCalendarId(calendars)
  const created = await insertGoogleCalendarEvent(calId, r.google)
  return { ok: true, htmlLink: created.htmlLink, created: 1 }
}

export function exportTasksAsIcsFile(
  tasks: TaskCalendarSource[],
  fileName: string,
  options: TaskCalendarMapOptions = {},
): { downloaded: number; skipped: number } {
  return downloadTasksAsIcs(tasks, fileName, options)
}

export function safeIcsFileName(base: string): string {
  const stem = base.replace(/\.tsk\.json$/i, '').replace(/[^\w.-]+/g, '-')
  return `${stem || 'aufgaben'}-kalender.ics`
}