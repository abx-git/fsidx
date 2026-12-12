import { describe, expect, it } from 'vitest'
import {
  cursorAfterEvent,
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

  it('includes every descendant in preorder tree order', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      ...base,
      {
        id: 'gc',
        parentId: 'c1',
        title: 'Grandchild',
        order: 1,
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
    ]
    const { slots } = scheduleSubtreeSlots('root', tasks, {
      now: nd(2026, 1, 1, 8, 0),
    })
    expect(slots.map((s) => s.task.id)).toEqual(['root', 'c1', 'gc', 'c2'])
  })

  it('chains non-anchor nodes gaplessly after the previous slot', () => {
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

  it('keeps anchor dueDate exactly and continues chain after it', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      ...base.slice(0, 2),
      {
        id: 'c2',
        parentId: 'root',
        title: 'Fixed child',
        order: 2,
        dueDate: nd(2026, 5, 10, 15, 0).toISOString(),
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
    ]
    const { slots } = scheduleSubtreeSlots('root', tasks, {})
    const c1 = slots.find((s) => s.task.id === 'c1')!
    const fixed = slots.find((s) => s.task.id === 'c2')!
    expect(c1.end.getTime()).toBe(slots[0]!.end.getTime() + effortToDurationMs(2, 'hours'))
    expect(fixed.start.getHours()).toBe(15)
    expect(fixed.end.getTime()).toBe(
      fixed.start.getTime() + effortToDurationMs(1, 'hours'),
    )
  })

  it('schedules deep subtree from export root, not only direct children', () => {
    const tasks: TaskCalendarSubtreeNode[] = [
      {
        id: 'root',
        parentId: null,
        title: 'Root',
        dueDate: nd(2026, 8, 1, 10, 0).toISOString(),
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
      {
        id: 'mid',
        parentId: 'root',
        title: 'Mid',
        order: 1,
        status: 'open',
        effort: 1,
        effortUnit: 'hours',
      },
      {
        id: 'leaf',
        parentId: 'mid',
        title: 'Leaf',
        order: 1,
        status: 'open',
        effort: 2,
        effortUnit: 'hours',
      },
    ]
    const { slots } = scheduleSubtreeSlots('mid', tasks, {
      now: nd(2026, 8, 1, 12, 0),
    })
    expect(slots.map((s) => s.task.id)).toEqual(['mid', 'leaf'])
    expect(slots[0]!.start.getTime()).toBe(nd(2026, 8, 1, 12, 0).getTime())
    expect(slots[1]!.start.getTime()).toBe(slots[0]!.end.getTime())
  })

  it('uses next calendar day after all-day anchor then continues chain', () => {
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

  it('plans every node when no anchor exists using now as first start', () => {
    const now = nd(2026, 3, 1, 8, 0)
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
        effort: 1,
        effortUnit: 'hours',
      },
    ]
    const { slots, warnings } = scheduleSubtreeSlots('root', tasks, { now })
    expect(warnings).toHaveLength(0)
    expect(slots).toHaveLength(2)
    expect(slots[0].start.getTime()).toBe(now.getTime())
    expect(slots[1].start.getTime()).toBe(slots[0].end.getTime())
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