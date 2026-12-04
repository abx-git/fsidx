import { spawn } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { Plugin } from 'vite'

const PREFIX = '/__fsidx/git'

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function runGit(args: string[], opts?: { cwd?: string }): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, {
      cwd: opts?.cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout?.on('data', (d: Buffer) => {
      stdout += d.toString()
    })
    child.stderr?.on('data', (d: Buffer) => {
      stderr += d.toString()
    })
    child.on('error', (err) => reject(err))
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }))
  })
}

function parseGitVersion(stdout: string): string | null {
  const m = stdout.trim().match(/git version (\S+)/i)
  return m?.[1] ?? null
}

function isSafeRepoCwd(cwd: string): boolean {
  if (!cwd || typeof cwd !== 'string') return false
  if (!path.isAbsolute(cwd)) return false
  if (cwd.includes('\0')) return false
  return true
}

/** POSIX-Pfad innerhalb des Repos — kein `..`, kein absolut. */
function sanitizeRepoRelativeFilePath(filePath: string): string | null {
  const norm = filePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!norm || norm.includes('\0')) return null
  const parts = norm.split('/')
  if (parts.some((p) => p === '..' || p === '.')) return null
  return parts.join('/')
}

function resolveRepoFileAbsolute(cwd: string, filePath: string): string | null {
  const rel = sanitizeRepoRelativeFilePath(filePath)
  if (!rel) return null
  const root = path.resolve(cwd)
  const abs = path.resolve(root, rel)
  if (!abs.startsWith(root + path.sep) && abs !== root) return null
  return abs
}

const SAFE_REV = /^[A-Za-z0-9_^/~.@:{}\-]+$/

function sanitizeGitRev(rev: string, allowSpecial: boolean): string | null {
  const t = rev.trim()
  if (!t) return null
  if (allowSpecial && (t === 'WORKTREE' || t === 'INDEX')) return t
  if (!SAFE_REV.test(t)) return null
  return t
}

export function fsidxGitBridgePlugin(): Plugin {
  return {
    name: 'fsidx-git-bridge',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] ?? ''
        if (!url.startsWith(PREFIX)) {
          next()
          return
        }

        if (url === `${PREFIX}/capabilities` && req.method === 'GET') {
          try {
            const { code, stdout, stderr } = await runGit(['--version'])
            if (code !== 0) {
              sendJson(res, 200, {
                available: false,
                reason: stderr.trim() || 'git --version fehlgeschlagen',
              })
              return
            }
            sendJson(res, 200, {
              available: true,
              version: parseGitVersion(stdout),
              versionLine: stdout.trim(),
            })
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Git nicht ausführbar'
            const missing = (err as NodeJS.ErrnoException).code === 'ENOENT'
            sendJson(res, 200, {
              available: false,
              reason: missing ? 'Git ist nicht installiert oder nicht im PATH.' : msg,
            })
          }
          return
        }

        if (url === `${PREFIX}/push` && req.method === 'POST') {
          let payload: { cwd?: string; remote?: string; branch?: string }
          try {
            payload = JSON.parse(await readBody(req)) as { cwd?: string; remote?: string; branch?: string }
          } catch {
            sendJson(res, 400, { ok: false, error: 'Ungültiger JSON-Body.' })
            return
          }
          const cwd = payload.cwd?.trim()
          if (!cwd || !isSafeRepoCwd(cwd)) {
            sendJson(res, 400, { ok: false, error: 'cwd muss ein absoluter Repository-Pfad sein.' })
            return
          }
          const remote = (payload.remote?.trim() || 'origin').replace(/^-+/, '')
          const branch = payload.branch?.trim()
          const args = ['-C', cwd, 'push', remote]
          if (branch) args.push(branch)
          try {
            const { code, stdout, stderr } = await runGit(args)
            if (code !== 0) {
              sendJson(res, 200, {
                ok: false,
                error: stderr.trim() || stdout.trim() || `git push exit ${code}`,
                stdout: stdout.trim(),
                stderr: stderr.trim(),
              })
              return
            }
            sendJson(res, 200, { ok: true, stdout: stdout.trim(), stderr: stderr.trim() })
          } catch (err) {
            sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'git push fehlgeschlagen',
            })
          }
          return
        }

        if (url === `${PREFIX}/diff` && req.method === 'POST') {
          let payload: { cwd?: string; filePath?: string; baseRev?: string; compareRev?: string }
          try {
            payload = JSON.parse(await readBody(req)) as typeof payload
          } catch {
            sendJson(res, 400, { ok: false, error: 'Ungültiger JSON-Body.' })
            return
          }
          const cwd = payload.cwd?.trim()
          const filePath = payload.filePath?.trim()
          const baseRev = sanitizeGitRev(payload.baseRev ?? 'HEAD', false) ?? 'HEAD'
          const compareRev = sanitizeGitRev(payload.compareRev ?? 'WORKTREE', true)
          if (!cwd || !isSafeRepoCwd(cwd) || !filePath || !sanitizeRepoRelativeFilePath(filePath)) {
            sendJson(res, 400, { ok: false, error: 'cwd und filePath erforderlich.' })
            return
          }
          if (!compareRev) {
            sendJson(res, 400, { ok: false, error: 'Ungültige Revision.' })
            return
          }
          try {
            let args: string[]
            if (compareRev === 'WORKTREE') {
              args = ['-C', cwd, 'diff', baseRev, '--', filePath]
            } else if (compareRev === 'INDEX') {
              args = ['-C', cwd, 'diff', '--cached', '--', filePath]
            } else {
              args = ['-C', cwd, 'diff', baseRev, compareRev, '--', filePath]
            }
            const { code, stdout, stderr } = await runGit(args)
            if (code !== 0 && code !== 1) {
              sendJson(res, 200, {
                ok: false,
                error: stderr.trim() || stdout.trim() || `git diff exit ${code}`,
              })
              return
            }
            sendJson(res, 200, { ok: true, patch: stdout })
          } catch (err) {
            sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'git diff fehlgeschlagen',
            })
          }
          return
        }

        if (url === `${PREFIX}/blob` && req.method === 'POST') {
          let payload: { cwd?: string; filePath?: string; rev?: string }
          try {
            payload = JSON.parse(await readBody(req)) as typeof payload
          } catch {
            sendJson(res, 400, { ok: false, error: 'Ungültiger JSON-Body.' })
            return
          }
          const cwd = payload.cwd?.trim()
          const filePath = payload.filePath?.trim()
          const rev = sanitizeGitRev(payload.rev ?? 'HEAD', true)
          if (!cwd || !isSafeRepoCwd(cwd) || !filePath || !sanitizeRepoRelativeFilePath(filePath) || !rev) {
            sendJson(res, 400, { ok: false, error: 'cwd, filePath und rev erforderlich.' })
            return
          }
          try {
            if (rev === 'WORKTREE') {
              const abs = resolveRepoFileAbsolute(cwd, filePath)
              if (!abs) {
                sendJson(res, 400, { ok: false, error: 'Ungültiger Dateipfad.' })
                return
              }
              const content = await fs.readFile(abs, 'utf8')
              sendJson(res, 200, { ok: true, content })
              return
            }
            if (rev === 'INDEX') {
              const { code, stdout, stderr } = await runGit(['-C', cwd, 'show', `:${filePath}`])
              if (code !== 0) {
                sendJson(res, 200, { ok: false, error: stderr.trim() || 'Index-Version nicht lesbar.' })
                return
              }
              sendJson(res, 200, { ok: true, content: stdout })
              return
            }
            const { code, stdout, stderr } = await runGit(['-C', cwd, 'show', `${rev}:${filePath}`])
            if (code !== 0) {
              sendJson(res, 200, {
                ok: false,
                error: stderr.trim() || `Revision ${rev} für diese Datei nicht gefunden.`,
              })
              return
            }
            sendJson(res, 200, { ok: true, content: stdout })
          } catch (err) {
            sendJson(res, 500, {
              ok: false,
              error: err instanceof Error ? err.message : 'Blob lesen fehlgeschlagen',
            })
          }
          return
        }

        next()
      })
    },
  }
}