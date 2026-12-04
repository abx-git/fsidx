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

export type GitBlobRev = 'WORKTREE' | 'INDEX' | (string & {})

export interface GitDiffRequest {
  cwd: string
  filePath: string
  baseRev?: string
  compareRev?: GitBlobRev
}

export interface GitDiffResult {
  ok: boolean
  patch?: string
  error?: string
}

export interface GitBlobRequest {
  cwd: string
  filePath: string
  rev: GitBlobRev
}

export interface GitBlobResult {
  ok: boolean
  content?: string
  error?: string
}

async function postGitBridge<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(bridgeUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  return (await res.json()) as T
}

export async function gitDiffViaBridge(req: GitDiffRequest): Promise<GitDiffResult> {
  const caps = await probeGitCli()
  if (!caps.bridgeReachable || !caps.available) {
    return { ok: false, error: caps.reason ?? 'Git-Bridge nicht verfügbar.' }
  }
  try {
    return await postGitBridge<GitDiffResult>('/diff', {
      cwd: req.cwd,
      filePath: req.filePath,
      baseRev: req.baseRev ?? 'HEAD',
      compareRev: req.compareRev ?? 'WORKTREE',
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'git diff fehlgeschlagen' }
  }
}

export async function gitBlobViaBridge(req: GitBlobRequest): Promise<GitBlobResult> {
  const caps = await probeGitCli()
  if (!caps.bridgeReachable || !caps.available) {
    return { ok: false, error: caps.reason ?? 'Git-Bridge nicht verfügbar.' }
  }
  try {
    return await postGitBridge<GitBlobResult>('/blob', req)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'git show fehlgeschlagen' }
  }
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