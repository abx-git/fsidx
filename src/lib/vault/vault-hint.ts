const MIN_OVERLAP_LEN = 3

/** Prüft, ob der Hinweis das Passwort nicht verrät. Gibt eine Fehlermeldung oder null zurück. */
export function validateVaultPasswordHint(password: string, hint: string): string | null {
  const h = hint.trim()
  if (!h) return null

  const p = password
  if (!p.trim()) {
    return 'Zuerst ein Passwort eingeben.'
  }

  const pl = p.toLowerCase()
  const hl = h.toLowerCase()

  if (pl === hl) {
    return 'Der Hinweis darf nicht mit dem Passwort übereinstimmen.'
  }
  if (p.length >= MIN_OVERLAP_LEN && hl.includes(pl)) {
    return 'Der Hinweis darf das Passwort nicht enthalten.'
  }
  if (h.length >= MIN_OVERLAP_LEN && pl.includes(hl)) {
    return 'Der Hinweis darf keine vollständige Wiedergabe des Passworts sein.'
  }

  return null
}