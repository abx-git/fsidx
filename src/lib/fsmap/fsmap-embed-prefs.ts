/** Wie r-base: Stämme, für die die eingebettete fsmap-Oberfläche aus bleibt. */
export type FsmapEmbedDisabledRoots = readonly string[]

export function normFsmapEmbedRoot(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '')
}

export function isFsmapEmbedDisabledForRoot(
  workspaceRoot: string,
  disabledRoots: FsmapEmbedDisabledRoots | undefined,
): boolean {
  if (!disabledRoots?.length) return false
  const norm = normFsmapEmbedRoot(workspaceRoot)
  return disabledRoots.some((r) => normFsmapEmbedRoot(r) === norm)
}

export function toggleFsmapEmbedDisabled(
  disabledRoots: FsmapEmbedDisabledRoots | undefined,
  workspaceRoot: string,
  disabled: boolean,
): string[] {
  const norm = normFsmapEmbedRoot(workspaceRoot)
  const set = new Set((disabledRoots ?? []).map(normFsmapEmbedRoot))
  if (disabled) set.add(norm)
  else set.delete(norm)
  return [...set]
}