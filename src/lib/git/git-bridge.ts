export const FSIDX_GIT_BRIDGE_PREFIX = '/__fsidx/git'

export interface GitCliCapabilities {
  available: boolean
  version: string | null
  versionLine?: string
  reason?: string
  /** Bridge erreichbar (Dev/Preview-Server), nicht nur Git-Binary. */
  bridgeReachable: boolean
}

export interface GitPushRequest {
  cwd: string
  remote?: string
  branch?: string
}

export interface GitPushResult {
  ok: boolean
  stdout?: string
  stderr?: string
  error?: string
}

let cachedCapabilities: GitCliCapabilities | null = null
let capabilitiesPromise: Promise<GitCliCapabilities> | null = null

function bridgeUrl(path: string): string {
  const base = import.meta.env.BASE_URL ?? '/'
  const root = base.endsWith('/') ? base.slice(0, -1) : base
  return `${root}${FSIDX_GIT_BRIDGE_PREFIX}${path}`
}

export function resetGitCapabilitiesCache(): void {
  cachedCapabilities = null
  capabilitiesPromise = null
}

/** Fragt den lokalen fsidx-Git-Bridge (Vite) ab — führt dort `git --version` aus. */
export async function probeGitCli(force = false): Promise<GitCliCapabilities> {
  if (!force && cachedCapabilities) return cachedCapabilities
  if (!force && capabilitiesPromise) return capabilitiesPromise

  capabilitiesPromise = (async () => {
    try {
      const res = await fetch(bridgeUrl('/capabilities'), {
        method: 'GET',
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) {
        const caps: GitCliCapabilities = {
          available: false,
          version: null,
          bridgeReachable: false,
          reason:
            res.status === 404
              ? 'Git-Bridge nicht aktiv (statisches Hosting ohne lokalen Server).'
              : `Git-Bridge HTTP ${res.status}`,
        }
        cachedCapabilities = caps
        return caps
      }
      const data = (await res.json()) as {
        available?: boolean
        version?: string | null
        versionLine?: string
        reason?: string
      }
      const caps: GitCliCapabilities = {
        available: Boolean(data.available),
        version: data.version ?? null,
        versionLine: data.versionLine,
        reason: data.reason,
        bridgeReachable: true,
      }
      cachedCapabilities = caps
      return caps
    } catch {
      const caps: GitCliCapabilities = {
        available: false,
        version: null,
        bridgeReachable: false,
        reason: 'Git-Bridge nicht erreichbar (kein lokaler Dev-/Preview-Server).',
      }
      cachedCapabilities = caps
      return caps
    } finally {
      capabilitiesPromise = null
    }
  })()

  return capabilitiesPromise
}

export async function gitPushViaBridge(req: GitPushRequest): Promise<GitPushResult> {
  const caps = await probeGitCli()
  if (!caps.bridgeReachable) {
    return { ok: false, error: caps.reason ?? 'Git-Bridge nicht verfügbar.' }
  }
  if (!caps.available) {
    return { ok: false, error: caps.reason ?? 'Git ist auf diesem System nicht installiert.' }
  }

  try {
    const res = await fetch(bridgeUrl('/push'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(req),
    })
    const data = (await res.json()) as GitPushResult
    if (!res.ok && !data.error) {
      return { ok: false, error: `HTTP ${res.status}` }
    }
    return data
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Push fehlgeschlagen' }
  }
}