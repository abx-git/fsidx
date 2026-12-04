import { resolveGitCwdFromAbsWorkspaceRoot } from './git-repo'

export interface GitCommandSnippet {
  id: string
  label: string
  description?: string
  command: string
}

function shellQuotePosix(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function scopeRelativePosix(scopePath: string): string {
  const norm = scopePath.replace(/\\/g, '/').replace(/^\/+/, '')
  return norm || '.'
}

export interface BuildGitCommandsOptions {
  workspaceRootName: string
  scopePath: string
  workspaceAbsPath: string
  isGitRepo: boolean
}

/** Klick-/kopierbare Shell-Befehle für manuelles Git im Terminal. */
export function buildGitCommandSnippets(opts: BuildGitCommandsOptions): GitCommandSnippet[] {
  const rel = scopeRelativePosix(opts.scopePath)
  const absRoot = opts.workspaceAbsPath.trim()
  const absCwd = absRoot ? resolveGitCwdFromAbsWorkspaceRoot(absRoot, opts.scopePath) : ''
  const displayRoot = opts.workspaceRootName.trim() || 'Workspace'
  const displayPath = rel === '.' ? displayRoot : `${displayRoot}/${rel}`

  const cdCommand = absCwd
    ? `cd ${shellQuotePosix(absCwd)}`
    : `# cd <absoluter Pfad>  # z. B. der Ordner „${displayPath}" auf deiner Platte`

  const pathArg =
    rel === '.' ? '' : ` -- ${shellQuotePosix(rel)}`
  const addTarget = rel === '.' ? '.' : shellQuotePosix(rel)

  const snippets: GitCommandSnippet[] = [
    {
      id: 'cd',
      label: 'In Workspace/Scope wechseln',
      description: absCwd ? absCwd : 'Absoluten Workspace-Pfad oben eintragen',
      command: cdCommand,
    },
  ]

  if (!opts.isGitRepo) {
    snippets.push({
      id: 'init',
      label: 'git init',
      description: 'Repository im aktuellen Ordner initialisieren',
      command: absCwd ? `cd ${shellQuotePosix(absCwd)} && git init` : 'git init',
    })
  }

  snippets.push(
    {
      id: 'status',
      label: 'git status',
      command: absCwd
        ? `cd ${shellQuotePosix(absCwd)} && git status`
        : `git status  # im Ordner ${displayPath}`,
    },
    {
      id: 'add',
      label: 'git add',
      description: rel === '.' ? 'Alle Änderungen' : `Nur ${rel}`,
      command: absCwd
        ? `cd ${shellQuotePosix(absCwd)} && git add -- ${addTarget}`
        : `git add -- ${addTarget}`,
    },
    {
      id: 'commit',
      label: 'git commit',
      command: absCwd
        ? `cd ${shellQuotePosix(absCwd)} && git commit -m "Update"`
        : 'git commit -m "Update"',
    },
    {
      id: 'push',
      label: 'git push',
      command: absCwd ? `cd ${shellQuotePosix(absCwd)} && git push` : 'git push',
    },
    {
      id: 'pull',
      label: 'git pull',
      command: absCwd ? `cd ${shellQuotePosix(absCwd)} && git pull` : 'git pull',
    },
    {
      id: 'remote-v',
      label: 'git remote',
      command: absCwd ? `cd ${shellQuotePosix(absCwd)} && git remote -v` : 'git remote -v',
    },
    {
      id: 'remote-add',
      label: 'git remote add',
      description: 'Platzhalter <URL> ersetzen',
      command: absCwd
        ? `cd ${shellQuotePosix(absCwd)} && git remote add origin <URL>`
        : 'git remote add origin <URL>',
    },
    {
      id: 'clone',
      label: 'git clone',
      description: 'Neues Repo klonen (<URL> und Zielordner anpassen)',
      command: `git clone <URL> ${shellQuotePosix(displayRoot)}`,
    },
  )

  if (rel !== '.') {
    snippets.push({
      id: 'status-scoped',
      label: 'git status (Scope)',
      command: absCwd
        ? `cd ${shellQuotePosix(absCwd)} && git status${pathArg}`
        : `git status${pathArg}`,
    })
  }

  return snippets
}