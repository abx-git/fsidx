import { useState } from 'react'
import { Loader2, X } from 'lucide-react'
import { getBoard, getBoardByShortLink, TrelloApiError } from '../../lib/trello/client'
import { parseTrelloBoardUrl } from '../../lib/trello/trello-file'
import { trelloCredentialsReady } from '../../lib/trello/auth'
import type { TrelloBoard } from '../../types/trello-api'

interface TrelloLinkBoardDialogProps {
  open: boolean
  onClose: () => void
  onLinked: (board: TrelloBoard) => void
  onNeedConnect: () => void
}

export function TrelloLinkBoardDialog({
  open,
  onClose,
  onLinked,
  onNeedConnect,
}: TrelloLinkBoardDialogProps) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) return null

  const resolve = async () => {
    if (!trelloCredentialsReady()) {
      onNeedConnect()
      return
    }
    setLoading(true)
    setError(null)
    try {
      const trimmed = input.trim()
      let board: TrelloBoard
      if (/^[a-zA-Z0-9]+$/.test(trimmed) && trimmed.length >= 8) {
        board = await getBoard(trimmed)
      } else if (trimmed.includes('trello.com')) {
        const { shortLink } = parseTrelloBoardUrl(trimmed)
        board = await getBoardByShortLink(shortLink)
      } else {
        board = await getBoardByShortLink(trimmed)
      }
      onLinked(board)
      onClose()
      setInput('')
    } catch (err) {
      setError(
        err instanceof TrelloApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Board konnte nicht verknüpft werden',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-700">
          <h2 className="text-sm font-semibold">Trello-Board verknüpfen</h2>
          <button type="button" onClick={onClose} aria-label="Schließen" className="rounded p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-4">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Board-URL (<code className="text-[10px]">trello.com/b/…</code>), Short-Link oder Board-ID.
          </p>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="w-full rounded border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
            placeholder="https://trello.com/b/AbCdEfGh/mein-board"
          />
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <button
            type="button"
            disabled={loading || !input.trim()}
            onClick={() => void resolve()}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#0079bf] py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Verknüpfen
          </button>
        </div>
      </div>
    </div>
  )
}