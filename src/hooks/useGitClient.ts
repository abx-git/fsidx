import { useCallback, useEffect, useState } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { probeGitCli, resetGitCapabilitiesCache, type GitCliCapabilities } from '../lib/git/git-bridge'
import { isGitRepositoryAtWorkspaceRoot } from '../lib/git/git-repo'
import { readWorkspaceAbsPath } from '../lib/git/workspace-abs-path'

export interface GitClientState {
  loading: boolean
  capabilities: GitCliCapabilities | null
  isGitRepo: boolean
  workspaceAbsPath: string
  /** Push-UI nur wenn Bridge+Git+Repo+Pfad. */
  canPush: boolean
  /** Diff-Viewer (Bridge + Repo + Workspace-Pfad). */
  canDiff: boolean
  refresh: () => void
}

export function useGitClient(
  fileSources: FileSourceStore | null,
  workspaceRootName: string,
): GitClientState {
  const [loading, setLoading] = useState(true)
  const [capabilities, setCapabilities] = useState<GitCliCapabilities | null>(null)
  const [isGitRepo, setIsGitRepo] = useState(false)
  const [workspaceAbsPath, setWorkspaceAbsPath] = useState(() =>
    readWorkspaceAbsPath(workspaceRootName),
  )
  const [tick, setTick] = useState(0)

  const refresh = useCallback(() => {
    setWorkspaceAbsPath(readWorkspaceAbsPath(workspaceRootName))
    setTick((t) => t + 1)
    resetGitCapabilitiesCache()
  }, [workspaceRootName])

  useEffect(() => {
    setWorkspaceAbsPath(readWorkspaceAbsPath(workspaceRootName))
  }, [workspaceRootName])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void (async () => {
      const [caps, repo] = await Promise.all([
        probeGitCli(tick > 0),
        isGitRepositoryAtWorkspaceRoot(fileSources),
      ])
      if (cancelled) return
      setCapabilities(caps)
      setIsGitRepo(repo)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [fileSources, tick])

  const repoReady =
    Boolean(capabilities?.available) &&
    Boolean(capabilities?.bridgeReachable) &&
    isGitRepo &&
    workspaceAbsPath.trim().length > 0 &&
    fileSources?.kind === 'handles'

  const canPush = repoReady
  const canDiff = repoReady

  return {
    loading,
    capabilities,
    isGitRepo,
    workspaceAbsPath,
    canPush,
    canDiff,
    refresh,
  }
}