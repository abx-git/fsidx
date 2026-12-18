import type { PersistedWorkspaceSession } from '../workspace-persist'
import type { FsidxMeta } from './types'

/**
 * Ob Navigation (Scope, Auswahl) aus der IDB-Sitzung zum geöffneten Workspace passt.
 * Gleicher Ordnername auf der Platte reicht nicht — .fsidx-Generation muss stimmen.
 */
export function sessionMatchesWorkspace(
  session: PersistedWorkspaceSession | null | undefined,
  rootName: string,
  meta: FsidxMeta | null,
): boolean {
  if (!session) return false
  const sessionRoot = session.slim?.rootName ?? session.manifest.rootName
  if (sessionRoot !== rootName) return false

  if (meta && session.slim?.onDisk) {
    return (
      session.slim.generation === meta.generation &&
      session.slim.indexedAt === meta.indexedAt
    )
  }

  if (meta) {
    return false
  }

  return !session.slim?.onDisk && session.manifest.rootName === rootName
}