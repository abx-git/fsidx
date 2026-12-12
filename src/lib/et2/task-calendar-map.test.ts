import { describe, expect, it } from 'vitest'
import {
  formatLocalDateOnly,
  mapTaskToCalendarEvent,
  mapTasksToCalendarEvents,
} from './task-calendar-map'

describe('task-calendar-map', () => {
  it('maps title and timed due with default 1h end', () => {
    const r = mapTaskToCalendarEvent(
      {
        id: 't1',
        title: 'Meeting',
        dueDate: '2026-06-10T15:30:00.000Z',
        status: 'open',
        fsidxPath: 'proj/Sprint.tsk.json#t1',
      },
      { timeZone: 'Europe/Berlin' },
    )
    expect('skipped' in r && r.skipped).toBe(false)
    if ('skipped' in r && r.skipped) return
    expect(r.google.summary).toBe('Meeting')
    expect(r.google.start.dateTime).toBeTruthy()
    expect(r.google.end.dateTime).toBeTruthy()
    const start = new Date(r.google.start.dateTime!)
    const end = new Date(r.google.end.dateTime!)
    expect(end.getTime() - start.getTime()).toBe(60 * 60 * 1000)
    expect(r.google.description).toContain('fsidx: proj/Sprint.tsk.json#t1')
  })

  it('maps date-only due as all-day with exclusive end next day', () => {
    const localMidnight = new Date(2026, 5, 10, 0, 0, 0, 0)
    const r = mapTaskToCalendarEvent(
      {
        id: 'd1',
        title: 'Deadline',
        dueDate: localMidnight.toISOString(),
        status: 'open',
      },
      { timeZone: 'Europe/Berlin' },
    )
    if ('skipped' in r && r.skipped) throw new Error('expected event')
    expect(r.allDay).toBe(true)
    expect(r.google.start.date).toBe(formatLocalDateOnly(localMidnight))
    expect(r.google.end.date).toBe(formatLocalDateOnly(new Date(2026, 5, 11, 0, 0, 0, 0)))
  })

  it('maps reminderDate to popup minutes before start', () => {
    const due = new Date(2026, 2, 1, 10, 0, 0, 0)
    const rem = new Date(2026, 2, 1, 9, 30, 0, 0)
    const r = mapTaskToCalendarEvent({
      id: 'r1',
      title: 'Call',
      dueDate: due.toISOString(),
      reminderDate: rem.toISOString(),
      status: 'open',
    })
    if ('skipped' in r && r.skipped) throw new Error('expected event')
    expect(r.google.reminders?.overrides?.[0]).toEqual({ method: 'popup', minutes: 30 })
  })

  it('skips cancelled tasks in bulk by default', () => {
    const { events, skipped } = mapTasksToCalendarEvents([
      { id: 'x', title: 'X', status: 'cancelled', dueDate: '2026-01-01T12:00:00.000Z' },
      {
        id: 'y',
        title: 'Y',
        status: 'open',
        dueDate: new Date(2026, 0, 2, 12, 0, 0, 0).toISOString(),
      },
    ])
    expect(skipped).toHaveLength(1)
    expect(events).toHaveLength(1)
  })

  it('marks done tasks as cancelled calendar status', () => {
    const r = mapTaskToCalendarEvent({
      id: 'done1',
      title: 'Old task',
      status: 'done',
      dueDate: new Date(2026, 0, 5, 14, 0, 0, 0).toISOString(),
    })
    if ('skipped' in r && r.skipped) throw new Error('expected event')
    expect(r.google.status).toBe('cancelled')
    expect(r.google.summary).toMatch(/Erledigt/)
  })

  it('includes link as source url', () => {
    const r = mapTaskToCalendarEvent({
      id: 'l1',
      title: 'Doc',
      link: 'https://example.com/doc',
      dueDate: new Date(2026, 0, 1, 9, 0, 0, 0).toISOString(),
      status: 'open',
    })
    if ('skipped' in r && r.skipped) throw new Error('expected event')
    expect(r.google.source?.url).toBe('https://example.com/doc')
  })
})