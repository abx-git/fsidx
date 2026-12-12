import {
  GOOGLE_CALENDAR_EVENTS_SCOPE,
  GOOGLE_OAUTH_CLIENT_ID,
  readStoredGoogleToken,
  storeGoogleToken,
} from './google-calendar-config'

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: { access_token?: string; expires_in?: number; error?: string }) => void
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void }
        }
      }
    }
  }
}

const GSI_SCRIPT = 'https://accounts.google.com/gsi/client'

let gsiLoadPromise: Promise<void> | null = null

function loadGsiScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gsiLoadPromise) return gsiLoadPromise
  gsiLoadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GSI_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Google Identity Services konnte nicht geladen werden.')), {
        once: true,
      })
      return
    }
    const script = document.createElement('script')
    script.src = GSI_SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Google Identity Services konnte nicht geladen werden.'))
    document.head.appendChild(script)
  })
  return gsiLoadPromise
}

export function hasGoogleCalendarSession(): boolean {
  return Boolean(readStoredGoogleToken())
}

/** Request OAuth token (GIS). Reuses session token when still valid. */
export async function ensureGoogleCalendarAccessToken(prompt = ''): Promise<string> {
  const existing = readStoredGoogleToken()
  if (existing) return existing.accessToken

  if (!GOOGLE_OAUTH_CLIENT_ID) {
    throw new Error(
      'Google OAuth Client-ID fehlt. Setze VITE_GOOGLE_OAUTH_CLIENT_ID in der Build-Umgebung.',
    )
  }

  await loadGsiScript()
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity Services nicht verfügbar.')
  }

  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      scope: GOOGLE_CALENDAR_EVENTS_SCOPE,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error))
          return
        }
        const token = response.access_token
        if (!token) {
          reject(new Error('Kein Zugriffstoken erhalten.'))
          return
        }
        storeGoogleToken(token, response.expires_in ?? 3600)
        resolve(token)
      },
    })
    client.requestAccessToken(prompt ? { prompt } : {})
  })
}