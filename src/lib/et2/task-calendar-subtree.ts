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

export type SubtreeScheduleWarningReason = 'no_anchor_in_subtree'

export interface SubtreeScheduleWarning {
  taskId: string
  title?: string
  reason: SubtreeScheduleWarningReason
}

interface PreorderEntry {
  task: TaskCalendarSubtreeNode
  path: string[]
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

/** Root + all descendants in preorder (parent before children, siblings by `order`). */
function flattenPreorder(
  rootId: string,
  byParent: Map<string | null, TaskCalendarSubtreeNode[]>,
  byId: Map<string, TaskCalendarSubtreeNode>,
  inSubtree: Set<string>,
): PreorderEntry[] {
  const out: PreorderEntry[] = []
  function walk(id: string, pathTitles: string[]) {
    const task = byId.get(id)
    if (!task || !inSubtree.has(id)) return
    const path = [...pathTitles, task.title || task.id]
    out.push({ task, path })
    for (const child of byParent.get(id) ?? []) walk(child.id, path)
  }
  walk(rootId, [])
  return out
}

/** Cursor after an event ends (next node in preorder without fixed start). */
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
 * Schedule root + entire descendant subtree in preorder: anchors keep due/reminder times;
 * other nodes chain gaplessly after the previous slot (duration from effort, default 1 h).
 */
export function scheduleSubtreeSlots(
  rootId: string,
  tasks: TaskCalendarSubtreeNode[],
  options: TaskCalendarMapOptions = {},
): { slots: ScheduledSubtreeSlot[]; skipped: SkippedCalendarTask[]; warnings: SubtreeScheduleWarning[] } {
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const byParent = buildChildrenMap(tasks)
  const inSubtree = collectDescendantIds(rootId, byParent)
  const preorder = flattenPreorder(rootId, byParent, byId, inSubtree)
  const skipped: SkippedCalendarTask[] = []
  const warnings: SubtreeScheduleWarning[] = []
  const skipCancelled = options.skipCancelled !== false
  const fallbackNow = options.now ?? new Date()
  let cursor: Date | null = null
  const slots: ScheduledSubtreeSlot[] = []

  for (const { task, path } of preorder) {
    if (skipCancelled && task.status === 'cancelled') {
      skipped.push({ skipped: true, taskId: task.id, reason: 'cancelled' })
      continue
    }

    const fixed = fixedAnchorStart(task)
    const allDay = fixed ? resolveAllDay(fixed, true) : false
    const start = fixed ? fixed : new Date((cursor ?? fallbackNow).getTime())
    const end = eventEnd(start, task, allDay)

    slots.push({
      task,
      start,
      end,
      allDay,
      treePath: path.join(' › '),
    })
    cursor = cursorAfterEvent(start, end, allDay)
  }

  return { slots, skipped, warnings }
}

export function formatSubtreeScheduleWarnings(warnings: SubtreeScheduleWarning[]): string {
  if (warnings.length === 0) return ''
  const lines = warnings.map((w) => {
    const label = w.title?.trim() || w.taskId
    return `• ${label}: kein Anker im Teilbaum (kein Fälligkeits-/Erinnerungsdatum)`
  })
  return `Einige Aufgaben konnten nicht eingeplant werden:\n${lines.join('\n')}`
}

export function mapSubtreeToCalendarEvents(
  rootId: string,
  tasks: TaskCalendarSubtreeNode[],
  options: TaskCalendarMapOptions = {},
): {
  events: MappedCalendarEvent[]
  skipped: SkippedCalendarTask[]
  warnings: SubtreeScheduleWarning[]
} {
  const { slots, skipped, warnings } = scheduleSubtreeSlots(rootId, tasks, options)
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
  return { events, skipped, warnings }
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