import { describe, expect, it } from 'vitest'
import {
  cursorAfterEvent,
  mapSubtreeToCalendarEvents,
  scheduleSubtreeSlots,
  type TaskCalendarSubtreeNode,
} from './task-calendar-subtree'
import { buildIcsCalendar } from './task-to-ics'

function nd(y: number, m: number, d: number, h = 0, min = 0): Date {
  return new Date(y, m, d, h, min, 0, 0)
}

function exampleATree(): TaskCalendarSubtreeNode[] {
  return [
    {
      id: 'A',
      parentId: null,
      title: 'A',
      status: 'open',
    },
    {
      id: 'A1',
      parentId: 'A',
      title: 'A1',
      order: 1,
      status: 'open',
      effort: 30,
      effortUnit: 'minutes',
    },
    {
      id: 'A2',
      parentId: 'A',
      title: 'A2',
      order: 2,
      status: 'open',
      effort: 45,
      effortUnit: 'minutes',
      body: 'Notizen A2',
    },
    {
      id: 'A3',
      parentId: 'A',
      title: 'A3',
      order: 3,
      status: 'open',
      body: 'ohne Angaben',
    },
    {
      id: 'A4',
      parentId: 'A',
      title: 'A4',
      order: 4,
      status: 'open',
      dueDate: nd(2026, 11, 12, 18, 0).toISOString(),
    },
  ]
}

describe('scheduleSubtreeSlots example A1–A4', () => {
  it('packs backward from A4 18:00 to A2 17:15 and A1 16:45; A spans children', () => {
    const { slots } = scheduleSubtreeSlots('A', exampleATree(), {})
    const byId = Object.fromEntries(slots.map((s) => [s.task.id, s]))

    expect(slots.map((s) => s.task.id).sort()).toEqual(['A', 'A1', 'A2', 'A3', 'A4'])

    expect(byId.A4.start.getTime()).toBe(nd(2026, 11, 12, 18, 0).getTime())
    expect(byId.A4.end.getTime()).toBe(byId.A4.start.getTime())

    expect(byId.A2.start.getTime()).toBe(nd(2026, 11, 12, 17, 15).getTime())
    expect(byId.A2.end.getTime()).toBe(nd(2026, 11, 12, 18, 0).getTime())
    expect(byId.A2.extraDescription).toContain('A3')

    expect(byId.A3.start.getTime()).toBe(byId.A2.start.getTime())
    expect(byId.A3.end.getTime()).toBe(byId.A2.end.getTime())

    expect(byId.A1.start.getTime()).toBe(nd(2026, 11, 12, 16, 45).getTime())
    expect(byId.A1.end.getTime()).toBe(byId.A2.start.getTime())

    expect(byId.A.start.getTime()).toBe(byId.A1.start.getTime())
    expect(byId.A.end.getTime()).toBe(byId.A4.end.getTime())
  })

  it('emits one calendar event per node including contained A3', () => {
    const { events } = mapSubtreeToCalendarEvents('A', exampleATree(), {})
    expect(events).toHaveLength(5)
    expect(new Set(events.map((e) => e.uid)).size).toBe(5)
    const a2 = events.find((e) => e.google.summary === 'A2')
    expect(a2?.google.description).toContain('Enthalten:')
    expect(a2?.google.description).toContain('A3')
  })

  it('ICS fallback writes one VEVENT per node', () => {
    const { events } = mapSubtreeToCalendarEvents('A', exampleATree(), {})
    const ics = buildIcsCalendar(events)
    const vevents = ics.match(/BEGIN:VEVENT/g) ?? []
    expect(vevents).toHaveLength(5)
  })
})

describe('cursorAfterEvent', () => {
  it('returns end for timed events', () => {
    const start = nd(2026, 1, 1, 10, 0)
    const end = nd(2026, 1, 1, 11, 0)
    expect(cursorAfterEvent(start, end, false).getTime()).toBe(end.getTime())
  })
})