export const VAULT_MARKER_FILENAME = '.fsidx-vault.json'
export const VAULT_FORMAT = 'fsidx-vault-v1'

export interface FsidxVaultMarker {
  format: typeof VAULT_FORMAT
  version: 1
  /** Krypto-Profil (identisch zu x-be Vault) */
  crypto: 'encrypted-vault-v1'
  title?: string
  /** Erinnerungshilfe bei vergessenem Passwort (Klartext im Marker, nicht das Passwort selbst). */
  passwordHint?: string
}

export function vaultMarkerContent(title?: string, passwordHint?: string): string {
  const doc: FsidxVaultMarker = {
    format: VAULT_FORMAT,
    version: 1,
    crypto: 'encrypted-vault-v1',
  }
  if (title?.trim()) doc.title = title.trim()
  const hint = passwordHint?.trim()
  if (hint) doc.passwordHint = hint
  return `${JSON.stringify(doc, null, 2)}\n`
}

export function parseVaultMarker(text: string): FsidxVaultMarker | null {
  try {
    const o = JSON.parse(text) as Partial<FsidxVaultMarker>
    if (o.format !== VAULT_FORMAT || o.version !== 1) return null
    if (o.crypto !== 'encrypted-vault-v1') return null
    const passwordHint =
      typeof (o as { passwordHint?: unknown }).passwordHint === 'string'
        ? (o as { passwordHint: string }).passwordHint.trim()
        : undefined
    return {
      format: VAULT_FORMAT,
      version: 1,
      crypto: 'encrypted-vault-v1',
      ...(typeof o.title === 'string' && o.title.trim() ? { title: o.title.trim() } : {}),
      ...(passwordHint ? { passwordHint } : {}),
    }
  } catch {
    return null
  }
}

export function vaultMarkerPath(vaultDirPath: string): string {
  return vaultDirPath ? `${vaultDirPath}/${VAULT_MARKER_FILENAME}` : VAULT_MARKER_FILENAME
}

export function isVaultMarkerPath(path: string): boolean {
  return path === VAULT_MARKER_FILENAME || path.endsWith(`/${VAULT_MARKER_FILENAME}`)
}