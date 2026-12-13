/** R-Base-Stämme, für die die eingebettete Workspace-Oberfläche nicht automatisch erscheint. */
export type RBaseEmbedDisabledRoots = readonly string[]

export function normRBaseEmbedRoot(path: string): string {
  return path.replace(/\\/g, '/')
}

export function isRBaseEmbedDisabledForRoot(
  workspaceRoot: string,
  disabledRoots: RBaseEmbedDisabledRoots | undefined,
): boolean {
  if (!disabledRoots?.length) return false
  const norm = normRBaseEmbedRoot(workspaceRoot)
  return disabledRoots.some((r) => normRBaseEmbedRoot(r) === norm)
}

export function toggleRBaseEmbedDisabled(
  disabledRoots: string[] | undefined,
  workspaceRoot: string,
  disabled: boolean,
): string[] {
  const norm = normRBaseEmbedRoot(workspaceRoot)
  const set = new Set((disabledRoots ?? []).map(normRBaseEmbedRoot))
  if (disabled) set.add(norm)
  else set.delete(norm)
  return [...set]
}