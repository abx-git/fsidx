import type { GoogleCalendarEventPayload } from './task-calendar-map'
import { ensureGoogleCalendarAccessToken } from './google-calendar-oauth'

const API_BASE = 'https://www.googleapis.com/calendar/v3'

export interface GoogleCalendarListEntry {
  id: string
  summary: string
  primary?: boolean
}

async function calendarFetch<T>(path: string, init: RequestInit, token: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const err = (await res.json()) as { error?: { message?: string } }
      if (err.error?.message) detail = err.error.message
    } catch {
      /* ignore */
    }
    throw new Error(`Google Kalender: ${detail}`)
  }
  return (await res.json()) as T
}

export async function listGoogleCalendars(): Promise<GoogleCalendarListEntry[]> {
  const token = await ensureGoogleCalendarAccessToken()
  const data = await calendarFetch<{ items?: GoogleCalendarListEntry[] }>(
    '/users/me/calendarList?minAccessRole=writer',
    { method: 'GET' },
    token,
  )
  return data.items ?? []
}

export function defaultCalendarId(calendars: GoogleCalendarListEntry[]): string {
  const primary = calendars.find((c) => c.primary)
  return primary?.id ?? calendars[0]?.id ?? 'primary'
}

export async function insertGoogleCalendarEvent(
  calendarId: string,
  event: GoogleCalendarEventPayload,
): Promise<{ id: string; htmlLink?: string }> {
  const token = await ensureGoogleCalendarAccessToken()
  return calendarFetch<{ id: string; htmlLink?: string }>(
    `/calendars/${encodeURIComponent(calendarId)}/events`,
    { method: 'POST', body: JSON.stringify(event) },
    token,
  )
}