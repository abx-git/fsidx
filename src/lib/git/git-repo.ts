import type { FileSourceStore } from '../file-sources'
import { joinPosix } from './posix-path'

/** Prüft über File-System-Access, ob der Workspace-Root ein Git-Repository ist. */
export async function isGitRepositoryAtWorkspaceRoot(store: FileSourceStore | null): Promise<boolean> {
  if (!store || store.kind !== 'handles') return false
  try {
    const gitDir = await store.root.getDirectoryHandle('.git', { create: false })
    await gitDir.getFileHandle('HEAD', { create: false })
    return true
  } catch {
    return false
  }
}

/** Absoluter Pfad = Workspace-Root + relativer Scope (POSIX). */
export function resolveGitCwdFromAbsWorkspaceRoot(absWorkspaceRoot: string, scopePath: string): string {
  const root = absWorkspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '')
  const rel = scopePath.replace(/^\/+/, '').replace(/\\/g, '/')
  if (!rel) return root
  return joinPosix(root, rel)
}