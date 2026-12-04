import {
  inferDarkmarkRootsFromMarkerEntries,
  mergeDarkmarkRootLists,
} from './darkmark/darkmark-roots'
import {
  inferRBaseRootsFromMarkerEntries,
  mergeRBaseRootLists,
} from './r-base/rbase-roots'
import { inferVaultRootsFromMarkerEntries, mergeVaultRootLists } from './vault/vault-paths'

export type WorkspaceSpecialRootsInput = {
  vaultRoots?: string[]
  rbaseRoots?: string[]
  darkmarkRoots?: string[]
}

/** Vault / R-Base / Darkmark roots merged from store and manifest marker paths (icons work after reload). */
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
    darkmarkRoots: mergeDarkmarkRootLists(
      fromStore?.darkmarkRoots,
      inferDarkmarkRootsFromMarkerEntries(entryPaths),
    ),
  }
}