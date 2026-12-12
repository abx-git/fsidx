import { describe, expect, it } from 'vitest'
import {
  cursorAfterEvent,
  formatSubtreeScheduleWarnings,
  scheduleSubtreeSlots,
  type TaskCalendarSubtreeNode,
} from './task-calendar-subtree'
import { effortToDurationMs } from './task-calendar-schedule-utils'

function nd(y: number, m: number, d: number, h = 0, min = 0): Date {
  return new Date(y, m, d, h, min, 0, 0)
}

describe('scheduleSubtreeSlots', () => {
  const base: TaskCalendarSubtreeNode[] = [
    {
      id: 'root',
      parentId: null,
      title: 'Parent',
      dueDate: nd(2026, 5, 10, 9, 0).toISOString(),
      effort: 1,
      effortUnit: 'hours',
      status: 'open',
    },
    {
      id: 'c1',
      parentId: 'root',
      title: 'Child A',
      order: 1,
      status: 'open',
      effort: 2,
      effortUnit: 'hours',
    },
    {
      id: 'c2',
      parentId: 'root',
      title: 'Child B',
      order: 2,
      status: 'open',
      effort: 1,
      effortUnit: 'hours',
    },
  ]

  it('chains children after parent without overlap when root is anchor', () => {
    const { slots } = scheduleSubtreeSlots('root', base, { timeZone: 'Europe/Berlin' })
    expect(slots).toHaveLength(3)
    const parent = slots[0]
    const a = slots[1]
    const b = slots[2]
    expect(parent.start.getHours()).toBe(9)
    expect(a.start.getTime()).toBe(parent.end.getTime())
    expect(b.start.getTime()).toBe(a.end.getTime())
    expect(a.end.getTime() - a.start.getTime()).toBe(effortToDurationMs(2, 'hours'))
  })

  it('schedules earlier sibling backward from anchored later sibling', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      {
        id: 'root',
        parentId: null,
        title: 'Root',
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
      {
        id: 'c1',
        parentId: 'root',
        title: 'Earlier',
        order: 1,
        status: 'open',
        effort: 2,
        effortUnit: 'hours',
      },
      {
        id: 'c2',
        parentId: 'root',
        title: 'Anchor',
        order: 2,
        dueDate: nd(2026, 5, 10, 15, 0).toISOString(),
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
    ]
    const { slots, warnings } = scheduleSubtreeSlots('root', tasks, {})
    expect(warnings).toHaveLength(0)
    const root = slots.find((s) => s.task.id === 'root')!
    const earlier = slots.find((s) => s.task.id === 'c1')!
    const anchor = slots.find((s) => s.task.id === 'c2')!
    expect(anchor.start.getHours()).toBe(15)
    expect(earlier.end.getTime()).toBe(anchor.start.getTime())
    expect(earlier.start.getTime()).toBe(
      anchor.start.getTime() - effortToDurationMs(2, 'hours'),
    )
    expect(root.end.getTime()).toBe(earlier.start.getTime())
  })

  it('keeps fixed dueDate on child independent of parent cursor', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      ...base.slice(0, 2),
      {
        id: 'c2',
        parentId: 'root',
        title: 'Fixed child',
        order: 2,
        dueDate: nd(2026, 5, 10, 15, 0).toISOString(),
        status: 'open',
      },
    ]
    const { slots } = scheduleSubtreeSlots('root', tasks, {})
    const fixed = slots.find((s) => s.task.id === 'c2')!
    expect(fixed.start.getHours()).toBe(15)
    const c1 = slots.find((s) => s.task.id === 'c1')!
    expect(c1.end.getTime()).toBe(fixed.start.getTime())
  })

  it('uses next calendar day slot after all-day parent then forward chain', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      {
        id: 'root',
        parentId: null,
        title: 'All day',
        dueDate: nd(2026, 6, 1, 0, 0).toISOString(),
        status: 'open',
      },
      {
        id: 'c1',
        parentId: 'root',
        title: 'Follow-up',
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
    ]
    const { slots } = scheduleSubtreeSlots('root', tasks, {})
    expect(slots[0].allDay).toBe(true)
    expect(slots[1].allDay).toBe(false)
    expect(slots[1].start.getDate()).toBe(2)
    expect(slots[1].start.getHours()).toBe(9)
  })

  it('mixes date-only and datetime anchors in one subtree', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      {
        id: 'root',
        parentId: null,
        title: 'All-day anchor',
        dueDate: nd(2026, 7, 10, 0, 0).toISOString(),
        status: 'open',
      },
      {
        id: 'mid',
        parentId: 'root',
        title: 'Between',
        status: 'open',
        effort: 2,
        effortUnit: 'hours',
      },
      {
        id: 'leaf',
        parentId: 'mid',
        title: 'Timed anchor',
        dueDate: nd(2026, 7, 12, 14, 0).toISOString(),
        status: 'open',
      },
    ]
    const { slots, warnings } = scheduleSubtreeSlots('root', tasks, {})
    expect(warnings).toHaveLength(0)
    expect(slots.find((s) => s.task.id === 'root')!.allDay).toBe(true)
    expect(slots.find((s) => s.task.id === 'leaf')!.start.getHours()).toBe(14)
    const mid = slots.find((s) => s.task.id === 'mid')!
    expect(mid.end.getTime()).toBe(slots.find((s) => s.task.id === 'leaf')!.start.getTime())
  })

  it('warns when no anchor exists in subtree', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      {
        id: 'root',
        parentId: null,
        title: 'Root',
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
      {
        id: 'c1',
        parentId: 'root',
        title: 'Child',
        status: 'open',
      },
    ]
    const { slots, warnings } = scheduleSubtreeSlots('root', tasks, {})
    expect(slots).toHaveLength(0)
    expect(warnings.length).toBeGreaterThanOrEqual(2)
    expect(formatSubtreeScheduleWarnings(warnings)).toContain('kein Anker')
  })

  it('builds tree path breadcrumbs', () => {
    const { slots } = scheduleSubtreeSlots('root', base, {})
    expect(slots[1].treePath).toBe('Parent › Child A')
  })
})

describe('cursorAfterEvent', () => {
  it('returns end for timed events', () => {
    const start = nd(2026, 1, 1, 10, 0)
    const end = nd(2026, 1, 1, 11, 0)
    expect(cursorAfterEvent(start, end, false).getTime()).toBe(end.getTime())
  })
})