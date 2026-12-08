import { AlertCircle, KeyRound } from 'lucide-react'
import { trelloApiKeyConfigured } from '../../lib/trello/auth'

interface TrelloConnectBannerProps {
  connected: boolean
  onConnect: () => void
}

export function TrelloConnectBanner({ connected, onConnect }: TrelloConnectBannerProps) {
  if (connected) return null

  const keyMissing = !trelloApiKeyConfigured()

  return (
    <div className="mx-3 mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="flex items-center gap-1.5 font-medium">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        Trello-Verbindung erforderlich
      </p>
      {keyMissing ? (
        <p className="mt-1 text-[11px] opacity-90">
          Dieses Deployment hat keinen <code className="text-[10px]">VITE_TRELLO_API_KEY</code> — siehe
          README.
        </p>
      ) : (
        <p className="mt-1 text-[11px] opacity-90">
          Einmalig autorisieren, damit fsidx dein Board lesen und Karten bearbeiten darf (Token nur in
          diesem Browser).
        </p>
      )}
      {!keyMissing && (
        <button
          type="button"
          onClick={onConnect}
          className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#0079bf] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#026aa7]"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Mit Trello verbinden
        </button>
      )}
    </div>
  )
}