const KEY_PREFIX = 'fsidx:workspace-abs:'

export function readWorkspaceAbsPath(rootName: string): string {
  if (typeof localStorage === 'undefined') return ''
  try {
    return localStorage.getItem(`${KEY_PREFIX}${rootName}`)?.trim() ?? ''
  } catch {
    return ''
  }
}

export function writeWorkspaceAbsPath(rootName: string, absPath: string): void {
  if (typeof localStorage === 'undefined') return
  const trimmed = absPath.trim()
  const key = `${KEY_PREFIX}${rootName}`
  try {
    if (!trimmed) localStorage.removeItem(key)
    else localStorage.setItem(key, trimmed)
  } catch {
    /* quota / private mode */
  }
}