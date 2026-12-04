import { spawn } from 'node:child_process'
import type { IncomingMessage, ServerResponse } from 'node:http'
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

        next()
      })
    },
  }
}