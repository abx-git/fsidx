import { Loader2, Shield, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { validateVaultPasswordHint } from '../../lib/vault/vault-hint'

export interface VaultCreateFormValues {
  name: string
  password: string
  passwordHint: string
}

interface VaultCreateDialogProps {
  open: boolean
  parentLabel: string
  onClose: () => void
  onSubmit: (values: VaultCreateFormValues) => Promise<void>
}

export function VaultCreateDialog({ open, parentLabel, onClose, onSubmit }: VaultCreateDialogProps) {
  const [name, setName] = useState('Tresor')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [passwordHint, setPasswordHint] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName('Tresor')
    setPassword('')
    setPasswordConfirm('')
    setPasswordHint('')
    setError(null)
    setBusy(false)
  }, [open])

  if (!open) return null

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Bitte einen Namen für den Tresor eingeben.')
      return
    }
    if (!password) {
      setError('Bitte ein Passwort festlegen.')
      return
    }
    if (password !== passwordConfirm) {
      setError('Passwort und Wiederholung stimmen nicht überein.')
      return
    }
    const hintError = validateVaultPasswordHint(password, passwordHint)
    if (hintError) {
      setError(hintError)
      return
    }

    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        name: trimmedName,
        password,
        passwordHint: passwordHint.trim(),
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tresor konnte nicht angelegt werden')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal>
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Shield className="h-4 w-4 text-blue-800" />
            Neuen Tresor anlegen
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-4 py-4">
          <p className="text-xs text-zinc-500">
            In <span className="font-medium text-zinc-700 dark:text-zinc-300">{parentLabel}</span> —
            Passwort wird nicht gespeichert, nur für die Krypto-Verschlüsselung verwendet.
          </p>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Name
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Passwort
            <input
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Passwort wiederholen
            <input
              type="password"
              autoComplete="new-password"
              spellCheck={false}
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSubmit()
              }}
              className="mt-1 w-full rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Hinweis (optional)
            <textarea
              rows={2}
              value={passwordHint}
              onChange={(e) => setPasswordHint(e.target.value)}
              placeholder="z. B. Merkhilfe ohne das Passwort selbst zu nennen"
              className="mt-1 w-full resize-y rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            />
          </label>

          {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
        </div>

        <div className="flex gap-2 border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-600"
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSubmit()}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-blue-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
            Tresor anlegen
          </button>
        </div>
      </div>
    </div>
  )
}