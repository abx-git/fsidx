import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { GitClientState } from '../hooks/useGitClient'
import { GitScopeToolsButton, GitScopeToolsDialog } from './git/GitScopeToolsDialog'

const toolBtn =
  'inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'

interface HeaderWorkspaceToolsProps {
  gitClient: GitClientState | null
  workspaceRootName: string
  scopePath: string
  onRefreshScope?: () => void
  refreshingScope?: boolean
}

export function HeaderWorkspaceTools({
  gitClient,
  workspaceRootName,
  scopePath,
  onRefreshScope,
  refreshingScope = false,
}: HeaderWorkspaceToolsProps) {
  const [gitToolsOpen, setGitToolsOpen] = useState(false)

  if (!gitClient && !onRefreshScope) return null

  return (
    <>
    {gitClient && (
      <GitScopeToolsButton
        workspaceRootName={workspaceRootName}
        scopePath={scopePath}
        gitClient={gitClient}
        className={toolBtn}
        onOpen={() => setGitToolsOpen(true)}
      />
    )}
    {onRefreshScope && (
      <button
        type="button"
        disabled={refreshingScope}
        onClick={onRefreshScope}
        className={toolBtn}
        title="Aktuellen Scope-Ordner mit dem Dateisystem abgleichen"
      >
        <RefreshCw className={`h-3 w-3 ${refreshingScope ? 'animate-spin' : ''}`} aria-hidden />
        Aktualisieren
      </button>
    )}
    {gitClient && gitToolsOpen && (
      <GitScopeToolsDialog
        open={gitToolsOpen}
        onClose={() => setGitToolsOpen(false)}
        workspaceRootName={workspaceRootName}
        scopePath={scopePath}
        gitClient={gitClient}
        onPathsSaved={() => gitClient.refresh()}
      />
    )}
    </>
  )
}