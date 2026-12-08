import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import {
  buildTrelloAuthorizeUrl,
  clearTrelloToken,
  getTrelloToken,
  setTrelloToken,
  trelloApiKeyConfigured,
  type TrelloTokenExpiration,
} from '../../lib/trello/auth'

interface TrelloConnectDialogProps {
  open: boolean
  onClose: () => void
  onConnected?: () => void
}

export function TrelloConnectDialog({ open, onClose, onConnected }: TrelloConnectDialogProps) {
  const [expiration, setExpiration] = useState<TrelloTokenExpiration>('never')
  const [manualToken, setManualToken] = useState('')

  useEffect(() => {
    if (!open) return
    setManualToken(getTrelloToken() ?? '')
  }, [open])

  if (!open) return null

  const authorize = () => {
    try {
      const url = buildTrelloAuthorizeUrl(expiration)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Autorisierung nicht möglich')
    }
  }

  const saveManual = () => {
    setTrelloToken(manualToken)
    onConnected?.()
    onClose()
  }

  const disconnect = () => {
    clearTrelloToken()
    setManualToken('')
    onConnected?.()
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trello-connect-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <h2 id="trello-connect-title" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Trello verbinden
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-4 p-4 text-sm text-zinc-700 dark:text-zinc-300">
          {!trelloApiKeyConfigured() ? (
            <p>
              Setze beim Build <code className="text-xs">VITE_TRELLO_API_KEY</code> (Trello Power-Up /
              Developer Key) und trage diese Origin im Trello-Portal als Allowed Origin ein.
            </p>
          ) : (
            <>
              <div>
                <p className="mb-2 text-xs text-zinc-500">Token-Gültigkeit bei Autorisierung</p>
                <label className="mr-3 text-xs">
                  <input
                    type="radio"
                    name="trello-exp"
                    checked={expiration === 'never'}
                    onChange={() => setExpiration('never')}
                    className="mr-1"
                  />
                  Unbegrenzt
                </label>
                <label className="text-xs">
                  <input
                    type="radio"
                    name="trello-exp"
                    checked={expiration === '30days'}
                    onChange={() => setExpiration('30days')}
                    className="mr-1"
                  />
                  30 Tage
                </label>
              </div>
              <button
                type="button"
                onClick={authorize}
                className="w-full rounded-md bg-[#0079bf] px-3 py-2 text-sm font-medium text-white hover:bg-[#026aa7]"
              >
                Bei Trello anmelden (neuer Tab)
              </button>
              <p className="text-[11px] text-zinc-500">
                Nach der Anmeldung leitet Trello zurück zu fsidx; das Token landet im URL-Fragment und wird
                lokal gespeichert. Alternativ Token manuell einfügen:
              </p>
              <textarea
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                rows={3}
                className="w-full rounded border border-zinc-300 bg-white px-2 py-1.5 font-mono text-[11px] dark:border-zinc-600 dark:bg-zinc-950"
                placeholder="Trello API token"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={saveManual}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-600 dark:hover:bg-zinc-800"
                >
                  Token speichern
                </button>
                <button
                  type="button"
                  onClick={disconnect}
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs text-red-800 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  Verbindung trennen
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}