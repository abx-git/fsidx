import {
  inferFsmapProjectDirsFromEntries,
  mergeFsmapRootLists,
} from './fsmap/fsmap-paths'
import {
  inferRBaseRootsFromMarkerEntries,
  mergeRBaseRootLists,
} from './r-base/rbase-roots'
import { inferVaultRootsFromMarkerEntries, mergeVaultRootLists } from './vault/vault-paths'

export type WorkspaceSpecialRootsInput = {
  vaultRoots?: string[]
  rbaseRoots?: string[]
  fsmapRoots?: string[]
}

/** Vault / R-Base / fsmap roots merged from store and manifest marker paths (icons work after reload). */
export function mergeWorkspaceSpecialRoots(
  entryPaths: readonly string[],
  fromStore?: WorkspaceSpecialRootsInput,
): Required<WorkspaceSpecialRootsInput> {
  return {
    vaultRoots: mergeVaultRootLists(
      fromStore?.vaultRoots,
      inferVaultRootsFromMarkerEntries(entryPaths),
    ),
    rbaseRoots: mergeRBaseRootLists(
      fromStore?.rbaseRoots,
      inferRBaseRootsFromMarkerEntries(entryPaths),
    ),
    fsmapRoots: mergeFsmapRootLists(
      fromStore?.fsmapRoots,
      inferFsmapProjectDirsFromEntries(entryPaths),
    ),
  }
}