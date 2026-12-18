import { ClipboardCopy, GitBranch, Loader2, Upload, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { copyTextToClipboard } from '../../lib/clipboard'
import { gitPushViaBridge } from '../../lib/git/git-bridge'
import { buildGitCommandSnippets } from '../../lib/git/git-command-snippets'
import { resolveGitCwdFromAbsWorkspaceRoot } from '../../lib/git/git-repo'
import { readWorkspaceAbsPath, writeWorkspaceAbsPath } from '../../lib/git/workspace-abs-path'
import type { GitClientState } from '../../hooks/useGitClient'

interface GitScopeToolsDialogProps {
  open: boolean
  onClose: () => void
  workspaceRootName: string
  scopePath: string
  gitClient: GitClientState
  onPathsSaved: () => void
}

export function GitScopeToolsButton({
  gitClient,
  onOpen,
  className,
}: {
  workspaceRootName: string
  scopePath: string
  gitClient: GitClientState
  onOpen: () => void
  className?: string
}) {
  const title = gitClient.loading
    ? 'Git wird geprüft…'
    : gitClient.capabilities?.available
      ? `Git ${gitClient.capabilities.version ?? ''} — Befehle & Push`
      : 'Git-Befehle (CLI nicht verfügbar)'

  return (
    <button
      type="button"
      onClick={onOpen}
      className={
        className ??
        'inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200'
      }
      title={title}
    >
      <GitBranch className="h-3 w-3" aria-hidden />
      Git
      {!gitClient.loading && gitClient.capabilities?.available && (
        <span className="text-[9px] text-emerald-700 dark:text-emerald-400">OK</span>
      )}
    </button>
  )
}

export function GitScopeToolsDialog({
  open,
  onClose,
  workspaceRootName,
  scopePath,
  gitClient,
  onPathsSaved,
}: GitScopeToolsDialogProps) {
  const [absPathDraft, setAbsPathDraft] = useState(() =>
    readWorkspaceAbsPath(workspaceRootName),
  )
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushMessage, setPushMessage] = useState<string | null>(null)

  const commands = useMemo(
    () =>
      buildGitCommandSnippets({
        workspaceRootName,
        scopePath,
        workspaceAbsPath: absPathDraft,
        isGitRepo: gitClient.isGitRepo,
      }),
    [workspaceRootName, scopePath, absPathDraft, gitClient.isGitRepo],
  )

  if (!open) return null

  const caps = gitClient.capabilities

  const saveAbsPath = () => {
    writeWorkspaceAbsPath(workspaceRootName, absPathDraft)
    onPathsSaved()
  }

  const copyCmd = async (id: string, text: string) => {
    try {
      await copyTextToClipboard(text)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(null), 2000)
    } catch {
      window.prompt('Befehl manuell kopieren:', text)
    }
  }

  const runPush = async () => {
    setPushMessage(null)
    const root = absPathDraft.trim()
    if (!root) {
      setPushMessage('Bitte absoluten Workspace-Pfad speichern.')
      return
    }
    const cwd = resolveGitCwdFromAbsWorkspaceRoot(root, scopePath)
    setPushBusy(true)
    try {
      const result = await gitPushViaBridge({ cwd })
      if (result.ok) {
        setPushMessage(result.stdout || 'Push erfolgreich.')
      } else {
        setPushMessage(result.error || result.stderr || 'Push fehlgeschlagen.')
      }
    } finally {
      setPushBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal
      aria-labelledby="git-tools-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="flex max-h-[min(90vh,40rem)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div>
            <h2 id="git-tools-title" className="flex items-center gap-2 text-sm font-semibold">
              <GitBranch className="h-4 w-4" />
              Git
            </h2>
            <p className="text-[11px] text-zinc-500">Scope: {scopePath || '(Root)'}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 text-xs">
          <section className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-2 dark:border-zinc-700 dark:bg-zinc-950/50">
            <p className="font-medium text-zinc-800 dark:text-zinc-200">Git auf diesem Rechner</p>
            {gitClient.loading ? (
              <p className="mt-1 flex items-center gap-1 text-zinc-500">
                <Loader2 className="h-3 w-3 animate-spin" />
                Prüfe git --version…
              </p>
            ) : caps?.available ? (
              <p className="mt-1 text-emerald-800 dark:text-emerald-300">
                Installiert{caps.version ? ` (${caps.version})` : ''}
                {caps.bridgeReachable ? ' · Bridge aktiv' : ''}
              </p>
            ) : (
              <p className="mt-1 text-amber-900 dark:text-amber-200">
                {caps?.reason ?? 'Git nicht verfügbar.'} Push in der App ist deaktiviert — Terminal-Befehle
                unten kopieren.
              </p>
            )}
            {gitClient.isGitRepo ? (
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">Dieser Workspace ist ein Git-Repository.</p>
            ) : (
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">Kein .git im Workspace-Root (noch).</p>
            )}
          </section>

          <label className="block">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Absoluter Pfad zum Workspace-Root
            </span>
            <span className="mt-0.5 block text-[10px] text-zinc-500">
              Für cd … und Push — nur lokal gespeichert, nicht hochgeladen.
            </span>
            <input
              type="text"
              value={absPathDraft}
              onChange={(e) => setAbsPathDraft(e.target.value)}
              placeholder="/Users/you/Projekte/fsidx"
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5 font-mono text-[11px] dark:border-zinc-600 dark:bg-zinc-950"
            />
            <button
              type="button"
              onClick={saveAbsPath}
              className="mt-1 rounded border border-zinc-300 px-2 py-0.5 text-[11px] hover:bg-zinc-50 dark:border-zinc-600"
            >
              Pfad speichern
            </button>
          </label>

          {gitClient.canPush && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={pushBusy}
                onClick={() => void runPush()}
                className="inline-flex items-center gap-1 rounded-md bg-violet-800 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {pushBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                git push (über Bridge)
              </button>
            </div>
          )}
          {pushMessage && (
            <p className="whitespace-pre-wrap rounded border border-zinc-200 bg-zinc-50 p-2 font-mono text-[10px] dark:border-zinc-700 dark:bg-zinc-950">
              {pushMessage}
            </p>
          )}

          <section>
            <p className="mb-2 font-medium text-zinc-800 dark:text-zinc-200">Befehle fürs Terminal</p>
            <ul className="space-y-2">
              {commands.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-zinc-200 p-2 dark:border-zinc-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-800 dark:text-zinc-200">{item.label}</p>
                      {item.description && (
                        <p className="text-[10px] text-zinc-500">{item.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyCmd(item.id, item.command)}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded border border-zinc-300 px-1.5 py-0.5 text-[10px] hover:bg-zinc-50 dark:border-zinc-600"
                    >
                      <ClipboardCopy className="h-3 w-3" />
                      {copiedId === item.id ? 'Kopiert' : 'Kopieren'}
                    </button>
                  </div>
                  <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all rounded bg-zinc-100 px-2 py-1 font-mono text-[10px] text-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                    {item.command}
                  </pre>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}