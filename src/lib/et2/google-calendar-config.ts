export const GOOGLE_CALENDAR_EVENTS_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

const SESSION_KEY = 'fsidx.googleCalendarAuth'

export const GOOGLE_OAUTH_CLIENT_ID =
  (import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID as string | undefined)?.trim() ?? ''

export interface StoredGoogleToken {
  accessToken: string
  expiresAt: number
}

export function readStoredGoogleToken(): StoredGoogleToken | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredGoogleToken
    if (!parsed.accessToken || !parsed.expiresAt) return null
    if (parsed.expiresAt <= Date.now() + 30_000) {
      sessionStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function storeGoogleToken(accessToken: string, expiresInSeconds: number): void {
  const expiresAt = Date.now() + Math.max(60, expiresInSeconds) * 1000
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken, expiresAt } satisfies StoredGoogleToken))
}

export function clearStoredGoogleToken(): void {
  sessionStorage.removeItem(SESSION_KEY)
}

export function isGoogleCalendarConfigured(): boolean {
  return GOOGLE_OAUTH_CLIENT_ID.length > 0
}

export function hasGoogleCalendarSession(): boolean {
  return Boolean(readStoredGoogleToken())
}