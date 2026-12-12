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

interface MutableSlot {
  start: Date
  end: Date
  allDay: boolean
  hasFixed: boolean
}

function fixedAnchorStart(task: TaskCalendarSubtreeNode): Date | null {
  return parseIsoDate(task.dueDate) ?? parseIsoDate(task.reminderDate)
}

function hasFixedAnchor(task: TaskCalendarSubtreeNode): boolean {
  return fixedAnchorStart(task) !== null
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

function backwardEndBefore(nextStart: Date, nextAllDay: boolean): Date {
  if (nextAllDay) return new Date(nextStart.getTime())
  return new Date(nextStart.getTime())
}

function scheduleForward(
  task: TaskCalendarSubtreeNode,
  cursor: Date,
  slotById: Map<string, MutableSlot>,
) {
  const start = new Date(cursor.getTime())
  const allDay = false
  const end = eventEnd(start, task, allDay)
  slotById.set(task.id, { start, end, allDay, hasFixed: false })
}

function scheduleBackward(
  task: TaskCalendarSubtreeNode,
  beforeStart: Date,
  beforeAllDay: boolean,
  slotById: Map<string, MutableSlot>,
): Date {
  const end = backwardEndBefore(beforeStart, beforeAllDay)
  const duration = effortToDurationMs(task.effort, task.effortUnit)
  const start = new Date(end.getTime() - duration)
  const allDay = false
  const computedEnd = new Date(start.getTime() + duration)
  slotById.set(task.id, { start, end: computedEnd, allDay, hasFixed: false })
  return start
}

function isCancelled(task: TaskCalendarSubtreeNode, skipCancelled: boolean): boolean {
  return skipCancelled && task.status === 'cancelled'
}

/**
 * Schedule a subtree (root + descendants): anchors keep fixed times; other nodes form a
 * continuous chain via backward fill toward anchors and forward fill after the last anchor.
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
  const slotById = new Map<string, MutableSlot>()
  const skipCancelled = options.skipCancelled !== false
  const fallbackNow = options.now ?? new Date()

  for (const { task } of preorder) {
    if (isCancelled(task, skipCancelled)) {
      skipped.push({ skipped: true, taskId: task.id, reason: 'cancelled' })
      continue
    }
    const fixed = fixedAnchorStart(task)
    if (fixed) {
      const allDay = resolveAllDay(fixed, true)
      const end = eventEnd(fixed, task, allDay)
      slotById.set(task.id, { start: fixed, end, allDay, hasFixed: true })
    }
  }

  const schedulable = preorder.filter((e) => !isCancelled(e.task, skipCancelled))
  const anchorCount = schedulable.filter((e) => hasFixedAnchor(e.task)).length

  if (anchorCount === 0) {
    if (options.allowWithoutDueDate) {
      let cursor = fallbackNow
      for (const { task } of schedulable) {
        if (slotById.has(task.id)) continue
        scheduleForward(task, cursor, slotById)
        const slot = slotById.get(task.id)!
        cursor = cursorAfterEvent(slot.start, slot.end, slot.allDay)
      }
    } else {
      for (const { task } of schedulable) {
        warnings.push({
          taskId: task.id,
          title: task.title,
          reason: 'no_anchor_in_subtree',
        })
      }
    }
  } else {
    const anchorIndices = schedulable
      .map((e, idx) => (hasFixedAnchor(e.task) ? idx : -1))
      .filter((idx) => idx >= 0)

    for (let a = anchorIndices.length - 1; a >= 0; a--) {
      const anchorIdx = anchorIndices[a]!
      const anchorSlot = slotById.get(schedulable[anchorIdx]!.task.id)!
      let cursor = anchorSlot.start
      let cursorAllDay = anchorSlot.allDay
      const stopBefore = a > 0 ? anchorIndices[a - 1]! : -1

      for (let i = anchorIdx - 1; i > stopBefore; i--) {
        const { task } = schedulable[i]!
        if (slotById.has(task.id)) continue
        cursor = scheduleBackward(task, cursor, cursorAllDay, slotById)
        cursorAllDay = false
      }
    }

    const lastAnchorIdx = anchorIndices[anchorIndices.length - 1]!
    const lastSlot = slotById.get(schedulable[lastAnchorIdx]!.task.id)!
    let cursor = cursorAfterEvent(lastSlot.start, lastSlot.end, lastSlot.allDay)

    for (let i = lastAnchorIdx + 1; i < schedulable.length; i++) {
      const { task } = schedulable[i]!
      if (slotById.has(task.id)) {
        const s = slotById.get(task.id)!
        cursor = cursorAfterEvent(s.start, s.end, s.allDay)
        continue
      }
      scheduleForward(task, cursor, slotById)
      const s = slotById.get(task.id)!
      cursor = cursorAfterEvent(s.start, s.end, s.allDay)
    }

    for (const { task } of schedulable) {
      if (slotById.has(task.id)) continue
      warnings.push({
        taskId: task.id,
        title: task.title,
        reason: 'no_anchor_in_subtree',
      })
    }
  }

  const slots: ScheduledSubtreeSlot[] = []
  for (const { task, path } of preorder) {
    if (isCancelled(task, skipCancelled)) continue
    const slot = slotById.get(task.id)
    if (!slot) continue
    slots.push({
      task,
      start: slot.start,
      end: slot.end,
      allDay: slot.allDay,
      treePath: path.join(' › '),
    })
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