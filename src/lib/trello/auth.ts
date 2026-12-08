const TOKEN_STORAGE_KEY = 'fsidx.trello.token.v1'
const TOKEN_SAVED_AT_KEY = 'fsidx.trello.tokenSavedAt.v1'

export function getTrelloApiKey(): string {
  return (import.meta.env.VITE_TRELLO_API_KEY as string | undefined)?.trim() ?? ''
}

export const TRELLO_API_KEY = getTrelloApiKey()

export function trelloApiKeyConfigured(): boolean {
  return getTrelloApiKey().length > 0
}

export function getTrelloToken(): string | null {
  if (typeof localStorage === 'undefined') return null
  const t = localStorage.getItem(TOKEN_STORAGE_KEY)?.trim()
  return t || null
}

export function setTrelloToken(token: string): void {
  if (typeof localStorage === 'undefined') return
  const trimmed = token.trim()
  if (!trimmed) {
    clearTrelloToken()
    return
  }
  localStorage.setItem(TOKEN_STORAGE_KEY, trimmed)
  localStorage.setItem(TOKEN_SAVED_AT_KEY, String(Date.now()))
}

export function clearTrelloToken(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(TOKEN_STORAGE_KEY)
  localStorage.removeItem(TOKEN_SAVED_AT_KEY)
}

export function trelloCredentialsReady(): boolean {
  return trelloApiKeyConfigured() && !!getTrelloToken()
}

export type TrelloTokenExpiration = 'never' | '30days'

export function buildTrelloAuthorizeUrl(expiration: TrelloTokenExpiration = 'never'): string {
  const key = getTrelloApiKey()
  if (!key) throw new Error('VITE_TRELLO_API_KEY fehlt.')
  const params = new URLSearchParams({
    key,
    name: 'fsidx',
    scope: 'read,write',
    expiration,
    response_type: 'token',
  })
  if (typeof window !== 'undefined') {
    params.set('return_url', window.location.href)
    params.set('callback_method', 'fragment')
  }
  return `https://trello.com/1/authorize?${params.toString()}`
}

/** Parse token from Trello redirect hash: #token=…&… */
export function parseTokenFromAuthorizeHash(hash: string): string | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (!raw) return null
  const params = new URLSearchParams(raw)
  const token = params.get('token')?.trim()
  return token || null
}

export function consumeTrelloTokenFromLocation(): boolean {
  if (typeof window === 'undefined') return false
  const token = parseTokenFromAuthorizeHash(window.location.hash)
  if (!token) return false
  setTrelloToken(token)
  const clean = `${window.location.pathname}${window.location.search}`
  window.history.replaceState(null, '', clean)
  return true
}