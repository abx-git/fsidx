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
  extraDescription?: string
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
  extraDescription?: string
}

interface LayoutContext {
  byId: Map<string, TaskCalendarSubtreeNode>
  byParent: Map<string | null, TaskCalendarSubtreeNode[]>
  slotById: Map<string, MutableSlot>
  skipCancelled: boolean
  skipped: SkippedCalendarTask[]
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

/** Cursor after an event ends. */
export function cursorAfterEvent(start: Date, end: Date, allDay: boolean): Date {
  if (allDay) {
    const next = new Date(start.getTime())
    next.setDate(next.getDate() + 1)
    next.setHours(9, 0, 0, 0)
    return next
  }
  return new Date(end.getTime())
}

/** Effort duration; missing/zero effort is 0 (not the 1h map default). */
export function explicitDurationMs(task: Pick<TaskCalendarSubtreeNode, 'effort' | 'effortUnit'>): number {
  const e = task.effort ?? 0
  if (e <= 0) return 0
  return effortToDurationMs(e, task.effortUnit)
}

function resolveAllDay(start: Date, hasFixed: boolean): boolean {
  return hasFixed && isDateOnlyDue(start)
}

function leafEnd(start: Date, task: TaskCalendarSubtreeNode, allDay: boolean): Date {
  if (allDay) {
    const end = new Date(start.getTime())
    end.setDate(end.getDate() + 1)
    return end
  }
  const dur = explicitDurationMs(task)
  return dur > 0 ? new Date(start.getTime() + dur) : new Date(start.getTime())
}

function noteForContained(task: TaskCalendarSubtreeNode): string {
  const title = task.title?.trim() || task.id
  const body = task.body?.trim()
  return body ? `${title}\n${body}` : title
}

function attachContained(
  pending: TaskCalendarSubtreeNode[],
  host: TaskCalendarSubtreeNode,
  ctx: LayoutContext,
) {
  const hostSlot = ctx.slotById.get(host.id)
  if (!hostSlot || pending.length === 0) return
  const extra = pending.map(noteForContained).join('\n\n')
  hostSlot.extraDescription = [hostSlot.extraDescription, extra].filter(Boolean).join('\n\n')
  for (const p of pending) {
    ctx.slotById.set(p.id, {
      start: new Date(hostSlot.start.getTime()),
      end: new Date(hostSlot.end.getTime()),
      allDay: hostSlot.allDay,
    })
  }
}

function placeAnchorLeaf(task: TaskCalendarSubtreeNode, ctx: LayoutContext) {
  const fixed = fixedAnchorStart(task)
  if (!fixed) return
  const allDay = resolveAllDay(fixed, true)
  ctx.slotById.set(task.id, {
    start: fixed,
    end: leafEnd(fixed, task, allDay),
    allDay,
  })
}

function packSiblings(children: TaskCalendarSubtreeNode[], ctx: LayoutContext) {
  const items = children.filter((c) => !(ctx.skipCancelled && c.status === 'cancelled'))
  if (items.length === 0) return

  let lastPlaced = -1
  for (let i = 0; i < items.length; i++) {
    if (ctx.slotById.has(items[i]!.id)) lastPlaced = i
  }
  if (lastPlaced < 0) return

  let cursorStart = ctx.slotById.get(items[lastPlaced]!.id)!.start
  let pending: TaskCalendarSubtreeNode[] = []

  for (let i = lastPlaced - 1; i >= 0; i--) {
    const c = items[i]!
    const existing = ctx.slotById.get(c.id)
    if (existing) {
      if (pending.length) {
        const host = items[i + 1]
        if (host) attachContained(pending, host, ctx)
        pending = []
      }
      cursorStart = existing.start
      continue
    }

    const dur = explicitDurationMs(c)
    if (dur > 0) {
      const end = new Date(cursorStart.getTime())
      const start = new Date(end.getTime() - dur)
      ctx.slotById.set(c.id, { start, end, allDay: false })
      attachContained(pending, c, ctx)
      pending = []
      cursorStart = start
    } else {
      pending.unshift(c)
    }
  }

  if (pending.length) {
    attachContained(pending, items[lastPlaced]!, ctx)
  }

  const lastSlot = ctx.slotById.get(items[lastPlaced]!.id)
  if (!lastSlot) return
  let forwardCursor = cursorAfterEvent(lastSlot.start, lastSlot.end, lastSlot.allDay)
  for (let i = lastPlaced + 1; i < items.length; i++) {
    const c = items[i]!
    const existing = ctx.slotById.get(c.id)
    if (existing) {
      forwardCursor = cursorAfterEvent(existing.start, existing.end, existing.allDay)
      continue
    }
    const dur = explicitDurationMs(c)
    const start = new Date(forwardCursor.getTime())
    const end = dur > 0 ? new Date(start.getTime() + dur) : new Date(start.getTime())
    ctx.slotById.set(c.id, { start, end, allDay: false })
    forwardCursor = cursorAfterEvent(start, end, false)
  }
}

function envelopeParent(task: TaskCalendarSubtreeNode, children: TaskCalendarSubtreeNode[], ctx: LayoutContext) {
  const childSlots = children
    .map((c) => ctx.slotById.get(c.id))
    .filter((s): s is MutableSlot => Boolean(s))
  if (childSlots.length === 0) {
    placeAnchorLeaf(task, ctx)
    return
  }
  const start = new Date(Math.min(...childSlots.map((s) => s.start.getTime())))
  const end = new Date(Math.max(...childSlots.map((s) => s.end.getTime())))
  const allDay = childSlots.every((s) => s.allDay) && isDateOnlyDue(start)
  const fixed = fixedAnchorStart(task)
  if (fixed) {
    const ownAllDay = resolveAllDay(fixed, true)
    const ownEnd = leafEnd(fixed, task, ownAllDay)
    ctx.slotById.set(task.id, {
      start: fixed,
      end: ownEnd.getTime() > end.getTime() ? ownEnd : end,
      allDay: ownAllDay,
    })
    return
  }
  ctx.slotById.set(task.id, { start, end, allDay })
}

function layoutNode(taskId: string, ctx: LayoutContext) {
  const task = ctx.byId.get(taskId)
  if (!task) return
  if (ctx.skipCancelled && task.status === 'cancelled') {
    ctx.skipped.push({ skipped: true, taskId: task.id, reason: 'cancelled' })
    return
  }

  const children = ctx.byParent.get(taskId) ?? []
  for (const child of children) layoutNode(child.id, ctx)

  if (children.length > 0) {
    packSiblings(children, ctx)
    envelopeParent(task, children, ctx)
    return
  }

  placeAnchorLeaf(task, ctx)
}

/**
 * Bottom-up subtree schedule: anchors keep due/reminder times; earlier siblings
 * pack backward by effort; zero-effort nodes sit inside the next effort slot.
 * Parents span min child start … max child end.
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

  const ctx: LayoutContext = {
    byId,
    byParent,
    slotById: new Map(),
    skipCancelled: options.skipCancelled !== false,
    skipped,
  }

  if (byId.get(rootId)) layoutNode(rootId, ctx)

  const slots: ScheduledSubtreeSlot[] = []
  for (const { task, path } of preorder) {
    const slot = ctx.slotById.get(task.id)
    if (!slot) continue
    slots.push({
      task,
      start: slot.start,
      end: slot.end,
      allDay: slot.allDay,
      treePath: path.join(' › '),
      extraDescription: slot.extraDescription,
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
  const mapOpts: TaskCalendarMapOptions = {
    ...options,
    allowWithoutDueDate: true,
  }
  const { slots, skipped, warnings } = scheduleSubtreeSlots(rootId, tasks, mapOpts)
  const events: MappedCalendarEvent[] = []
  for (const slot of slots) {
    const r = mapTaskToCalendarEvent(slot.task, {
      ...mapOpts,
      scheduledStart: slot.start,
      scheduledEnd: slot.end,
      scheduledAllDay: slot.allDay,
      treePath: slot.treePath,
      extraDescription: slot.extraDescription,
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