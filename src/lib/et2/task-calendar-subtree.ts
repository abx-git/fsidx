import type { Et2TaskRecord } from '../../types/et2-tasks-bundle'
import type { TaskCalendarMapOptions, TaskCalendarSource, SkippedCalendarTask } from './task-calendar-map'
import {
  mapTaskToCalendarEvent,
  type MappedCalendarEvent,
} from './task-calendar-map'
import { parseIsoDate } from './task-datetime'
import { isDateOnlyDue } from './task-datetime'
import { effortToDurationMs } from './task-calendar-schedule-utils'

export { DEFAULT_DURATION_MS, effortToDurationMs, addLocalDays } from './task-calendar-schedule-utils'

/** Task row with hierarchy fields for subtree scheduling. */
export interface TaskCalendarSubtreeNode extends TaskCalendarSource {
  parentId?: string | null
  order?: number
}

export interface ScheduledSubtreeSlot {
  task: TaskCalendarSource
  start: Date
  end: Date
  allDay: boolean
  treePath: string
}

function fixedAnchorStart(task: TaskCalendarSubtreeNode): Date | null {
  return parseIsoDate(task.dueDate) ?? parseIsoDate(task.reminderDate)
}

function sortSiblings(a: TaskCalendarSubtreeNode, b: TaskCalendarSubtreeNode): number {
  const oa = a.order ?? 0
  const ob = b.order ?? 0
  if (oa !== ob) return oa - ob
  return (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base' })
}

function buildChildrenMap(tasks: TaskCalendarSubtreeNode[]): Map<string | null, TaskCalendarSubtreeNode[]> {
  const byParent = new Map<string | null, TaskCalendarSubtreeNode[]>()
  for (const t of tasks) {
    const key = t.parentId ?? null
    const list = byParent.get(key) ?? []
    list.push(t)
    byParent.set(key, list)
  }
  for (const list of byParent.values()) list.sort(sortSiblings)
  return byParent
}

function collectDescendantIds(rootId: string, byParent: Map<string | null, TaskCalendarSubtreeNode[]>): Set<string> {
  const out = new Set<string>([rootId])
  const stack = [rootId]
  while (stack.length) {
    const id = stack.pop()!
    for (const c of byParent.get(id) ?? []) {
      if (!out.has(c.id)) {
        out.add(c.id)
        stack.push(c.id)
      }
    }
  }
  return out
}

/** Cursor after an event ends (next sibling / child without fixed start). */
export function cursorAfterEvent(start: Date, end: Date, allDay: boolean): Date {
  if (allDay) {
    const next = new Date(start.getTime())
    next.setDate(next.getDate() + 1)
    next.setHours(9, 0, 0, 0)
    return next
  }
  return new Date(end.getTime())
}

function eventEnd(start: Date, task: TaskCalendarSubtreeNode, allDay: boolean): Date {
  if (allDay) {
    const end = new Date(start.getTime())
    end.setDate(end.getDate() + 1)
    return end
  }
  return new Date(start.getTime() + effortToDurationMs(task.effort, task.effortUnit))
}

function resolveAllDay(start: Date, hasFixed: boolean): boolean {
  return hasFixed && isDateOnlyDue(start)
}

/**
 * Schedule a subtree (root + descendants) with sequential slots for children without fixed due/reminder.
 */
export function scheduleSubtreeSlots(
  rootId: string,
  tasks: TaskCalendarSubtreeNode[],
  options: TaskCalendarMapOptions = {},
): { slots: ScheduledSubtreeSlot[]; skipped: SkippedCalendarTask[] } {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const byParent = buildChildrenMap(tasks)
  const inSubtree = collectDescendantIds(rootId, byParent)
  const slots: ScheduledSubtreeSlot[] = []
  const skipped: SkippedCalendarTask[] = []
  const skipCancelled = options.skipCancelled !== false

  const fallbackNow = options.now ?? new Date()

  function walk(taskId: string, pathTitles: string[], inheritedCursor: Date | null): Date {
    const task = byId.get(taskId)
    if (!task || !inSubtree.has(taskId)) return inheritedCursor ?? fallbackNow

    const path = [...pathTitles, task.title || task.id]

    if (skipCancelled && task.status === 'cancelled') {
      skipped.push({ skipped: true, taskId, reason: 'cancelled' })
      let cursor = inheritedCursor ?? fallbackNow
      for (const child of byParent.get(taskId) ?? []) {
        cursor = walk(child.id, path, cursor)
      }
      return cursor
    }

    const fixed = fixedAnchorStart(task)
    let start: Date | null = fixed
    if (!start) {
      if (inheritedCursor) start = new Date(inheritedCursor.getTime())
      else if (options.allowWithoutDueDate) start = fallbackNow
      else {
        skipped.push({ skipped: true, taskId, reason: 'no_schedulable_date' })
        let cursor = inheritedCursor ?? fallbackNow
        for (const child of byParent.get(taskId) ?? []) {
          cursor = walk(child.id, path, cursor)
        }
        return cursor
      }
    }

    const hasFixed = Boolean(fixed)
    const allDay = resolveAllDay(start, hasFixed)
    const end = eventEnd(start, task, allDay)
    const treePath = path.join(' › ')

    slots.push({ task, start, end, allDay, treePath })

    let cursor = cursorAfterEvent(start, end, allDay)
    for (const child of byParent.get(taskId) ?? []) {
      cursor = walk(child.id, path, cursor)
    }
    return cursor
  }

  if (!byId.get(rootId)) return { slots, skipped }

  walk(rootId, [], null)
  return { slots, skipped }
}

export function mapSubtreeToCalendarEvents(
  rootId: string,
  tasks: TaskCalendarSubtreeNode[],
  options: TaskCalendarMapOptions = {},
): { events: MappedCalendarEvent[]; skipped: SkippedCalendarTask[] } {
  const { slots, skipped } = scheduleSubtreeSlots(rootId, tasks, options)
  const events: MappedCalendarEvent[] = []
  for (const slot of slots) {
    const r = mapTaskToCalendarEvent(slot.task, {
      ...options,
      scheduledStart: slot.start,
      scheduledEnd: slot.end,
      scheduledAllDay: slot.allDay,
      treePath: slot.treePath,
    })
    if ('skipped' in r && r.skipped) skipped.push(r)
    else events.push(r as MappedCalendarEvent)
  }
  return { events, skipped }
}

/** Convert bundle task summaries / records to subtree nodes. */
export function recordsToSubtreeNodes(
  records: Pick<
    Et2TaskRecord,
    | 'id'
    | 'title'
    | 'body'
    | 'status'
    | 'parentId'
    | 'order'
    | 'tags'
    | 'dueDate'
    | 'reminderDate'
    | 'link'
    | 'effort'
    | 'effortUnit'
  >[],
  fsidxPathFor: (id: string) => string,
): TaskCalendarSubtreeNode[] {
  return records.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    status: r.status,
    parentId: r.parentId,
    order: r.order,
    tags: r.tags,
    dueDate: r.dueDate,
    reminderDate: r.reminderDate,
    link: r.link,
    effort: r.effort,
    effortUnit: r.effortUnit,
    fsidxPath: fsidxPathFor(r.id),
  }))
}