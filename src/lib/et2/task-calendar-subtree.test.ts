import { describe, expect, it } from 'vitest'
import { cursorAfterEvent, scheduleSubtreeSlots, type TaskCalendarSubtreeNode } from './task-calendar-subtree'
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

  it('chains children after parent without overlap', () => {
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
    expect(fixed.start.getTime()).not.toBe(slots[1]?.start.getTime())
  })

  it('uses next calendar day slot after all-day parent', () => {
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