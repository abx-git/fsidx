import type { MappedCalendarEvent } from './task-calendar-map'
import { mapTaskToCalendarEvent, mapTasksToCalendarEvents } from './task-calendar-map'
import type { TaskCalendarMapOptions, TaskCalendarSource } from './task-calendar-map'
import { downloadTextFile } from '../download-blob'

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function formatIcsUtc(d: Date): string {
  const y = d.getUTCFullYear()
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0')
  const da = String(d.getUTCDate()).padStart(2, '0')
  const h = String(d.getUTCHours()).padStart(2, '0')
  const mi = String(d.getUTCMinutes()).padStart(2, '0')
  const s = String(d.getUTCSeconds()).padStart(2, '0')
  return `${y}${mo}${da}T${h}${mi}${s}Z`
}

function formatIcsDateOnlyFromYmd(ymd: string): string {
  return ymd.replace(/-/g, '')
}

export function mappedEventToVevent(mapped: MappedCalendarEvent, dtStamp: Date): string {
  const g = mapped.google
  const lines: string[] = ['BEGIN:VEVENT']
  lines.push(`UID:${escapeIcsText(mapped.uid)}`)
  lines.push(`DTSTAMP:${formatIcsUtc(dtStamp)}`)
  lines.push(`SUMMARY:${escapeIcsText(g.summary)}`)
  if (g.description) lines.push(`DESCRIPTION:${escapeIcsText(g.description)}`)
  if (g.source?.url) lines.push(`URL:${escapeIcsText(g.source.url)}`)

  if (mapped.allDay && g.start.date && g.end.date) {
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnlyFromYmd(g.start.date)}`)
    lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnlyFromYmd(g.end.date)}`)
  } else if (g.start.dateTime && g.end.dateTime) {
    lines.push(`DTSTART:${formatIcsUtc(new Date(g.start.dateTime))}`)
    lines.push(`DTEND:${formatIcsUtc(new Date(g.end.dateTime))}`)
  }

  if (g.status === 'cancelled') lines.push('STATUS:CANCELLED')

  const popup = g.reminders?.overrides?.find((o) => o.method === 'popup')
  if (popup && popup.minutes > 0) {
    lines.push('BEGIN:VALARM')
    lines.push('ACTION:DISPLAY')
    lines.push(`TRIGGER:-PT${popup.minutes}M`)
    lines.push('END:VALARM')
  }

  lines.push('END:VEVENT')
  return lines.join('\r\n')
}

export function buildIcsCalendar(events: MappedCalendarEvent[], dtStamp = new Date()): string {
  const body = events.map((e) => mappedEventToVevent(e, dtStamp)).join('\r\n')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//fsidx//ET2 Tasks//DE',
    'CALSCALE:GREGORIAN',
    body,
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function downloadMappedEventsAsIcs(events: MappedCalendarEvent[], fileName: string): void {
  if (events.length === 0) return
  downloadTextFile(buildIcsCalendar(events), fileName, 'text/calendar;charset=utf-8')
}

export function downloadTasksAsIcs(
  tasks: TaskCalendarSource[],
  fileName: string,
  options: TaskCalendarMapOptions = {},
): { downloaded: number; skipped: number } {
  const { events, skipped } = mapTasksToCalendarEvents(tasks, options)
  if (events.length === 0) {
    return { downloaded: 0, skipped: skipped.length }
  }
  downloadTextFile(buildIcsCalendar(events), fileName, 'text/calendar;charset=utf-8')
  return { downloaded: events.length, skipped: skipped.length }
}

export function downloadSingleTaskAsIcs(
  task: TaskCalendarSource,
  fileName: string,
  options: TaskCalendarMapOptions = {},
): boolean {
  const r = mapTaskToCalendarEvent(task, options)
  if ('skipped' in r && r.skipped) return false
  downloadTextFile(buildIcsCalendar([r]), fileName, 'text/calendar;charset=utf-8')
  return true
}