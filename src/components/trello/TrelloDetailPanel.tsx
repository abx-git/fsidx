import { ExternalLink, LayoutDashboard, Loader2, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FsidxTrelloFile } from '../../types/trello-file'
import type { TrelloCard, TrelloList } from '../../types/trello-api'
import { trelloCredentialsReady } from '../../lib/trello/auth'
import { TrelloConnectBanner } from './TrelloConnectBanner'
import { TrelloBoardView } from './TrelloBoardView'
import { TrelloCardDetailForm } from './TrelloCardDetailForm'
import { TrelloLinkBoardDialog } from './TrelloLinkBoardDialog'

interface TrelloDetailPanelProps {
  trelloPath: string
  fileName: string
  doc: FsidxTrelloFile | null
  fileLoading: boolean
  fileError: string | null
  lists: TrelloList[]
  cards: TrelloCard[]
  cardsByListId: Map<string, TrelloCard[]>
  boardLoading: boolean
  boardError: string | null
  boardAuthExpired?: boolean
  selectedCardId: string | null
  canWrite: boolean
  onSelectCard: (cardId: string | null) => void
  onRefresh: () => void
  onConnect: () => void
  onBoardLinked: (board: { id: string; name: string; url: string; shortLink?: string }) => void
  onAddCard: (listId: string) => Promise<TrelloCard | undefined>
  cardEditor: {
    name: string
    desc: string
    dueLocal: string
    idList: string
    saving: boolean
    dirty: boolean
    error: string | null
    setName: (v: string) => void
    setDesc: (v: string) => void
    setDueLocal: (v: string) => void
    setIdList: (v: string) => void
  }
  onArchiveCard: () => void
}

export function TrelloDetailPanel({
  trelloPath,
  fileName,
  doc,
  fileLoading,
  fileError,
  lists,
  cards,
  cardsByListId,
  boardLoading,
  boardError,
  boardAuthExpired,
  selectedCardId,
  canWrite,
  onSelectCard,
  onRefresh,
  onConnect,
  onBoardLinked,
  onAddCard,
  cardEditor,
  onArchiveCard,
}: TrelloDetailPanelProps) {
  const [linkOpen, setLinkOpen] = useState(false)
  const connected = trelloCredentialsReady()

  const selectedCard = useMemo(
    () => cards.find((c) => c.id === selectedCardId) ?? null,
    [cards, selectedCardId],
  )

  const boardUrl = doc?.boardUrl

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <TrelloPanelHeader
        trelloPath={trelloPath}
        fileName={fileName}
        title={doc?.title ?? fileName}
        boardUrl={boardUrl}
        boardLoading={boardLoading}
        onRefresh={onRefresh}
        onLinkBoard={() => setLinkOpen(true)}
        hasBoard={!!doc?.boardId}
        canWrite={canWrite}
      />

      <TrelloConnectBanner connected={connected} onConnect={onConnect} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        {fileLoading && (
          <p className="flex items-center gap-2 p-3 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Datei…
          </p>
        )}
        {fileError && <p className="p-3 text-sm text-red-600">{fileError}</p>}

        {!doc?.boardId && !fileLoading && (
          <TrelloUnlinkedHint canWrite={canWrite} onLink={() => setLinkOpen(true)} />
        )}

        {doc?.boardId && connected && (
          <>
            {boardError && (
              <div className="px-3 py-2 text-xs text-red-600 dark:text-red-400">
                <p>{boardError}</p>
                {boardAuthExpired && (
                  <button
                    type="button"
                    onClick={onConnect}
                    className="mt-1 font-medium text-[#0079bf] hover:underline"
                  >
                    Token erneuern…
                  </button>
                )}
              </div>
            )}
            <div className="flex min-h-[220px] flex-col">
              <TrelloBoardView
                lists={lists}
                cardsByListId={cardsByListId}
                selectedCardId={selectedCardId}
                canWrite={canWrite}
                onSelectCard={(id) => onSelectCard(id)}
                onAddCard={(listId) => {
                  void (async () => {
                    const card = await onAddCard(listId)
                    if (card) onSelectCard(card.id)
                  })()
                }}
              />
            </div>
            <TrelloCardDetailForm
              card={selectedCard}
              lists={lists}
              canWrite={canWrite}
              name={cardEditor.name}
              desc={cardEditor.desc}
              dueLocal={cardEditor.dueLocal}
              idList={cardEditor.idList}
              saving={cardEditor.saving}
              dirty={cardEditor.dirty}
              error={cardEditor.error}
              onNameChange={cardEditor.setName}
              onDescChange={cardEditor.setDesc}
              onDueChange={cardEditor.setDueLocal}
              onListChange={cardEditor.setIdList}
              onArchive={onArchiveCard}
            />
          </>
        )}
      </div>

      <TrelloLinkBoardDialog
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        onLinked={onBoardLinked}
        onNeedConnect={() => {
          setLinkOpen(false)
          onConnect()
        }}
      />
    </div>
  )
}

function TrelloPanelHeader(props: {
  trelloPath: string
  fileName: string
  title: string
  boardUrl?: string
  boardLoading: boolean
  onRefresh: () => void
  onLinkBoard: () => void
  hasBoard: boolean
  canWrite: boolean
}) {
  const {
    trelloPath,
    fileName,
    title,
    boardUrl,
    boardLoading,
    onRefresh,
    onLinkBoard,
    hasBoard,
    canWrite,
  } = props

  return (
    <div className="shrink-0 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#0079bf]">
            <LayoutDashboard className="h-4 w-4" />
            Trello
          </p>
          <p className="truncate font-medium text-zinc-900 dark:text-zinc-100" title={title}>
            {title}
          </p>
          <p className="truncate font-mono text-[10px] text-zinc-500" title={trelloPath}>
            {fileName}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <button
            type="button"
            onClick={onRefresh}
            disabled={!hasBoard || boardLoading}
            className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-0.5 text-[10px] hover:bg-zinc-50 disabled:opacity-40 dark:border-zinc-600 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`h-3 w-3 ${boardLoading ? 'animate-spin' : ''}`} />
            Aktualisieren
          </button>
          {boardUrl && (
            <a
              href={boardUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[10px] text-[#0079bf] hover:underline"
            >
              Board
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {canWrite && !hasBoard && (
            <button
              type="button"
              onClick={onLinkBoard}
              className="rounded bg-[#0079bf] px-2 py-0.5 text-[10px] font-medium text-white"
            >
              Verknüpfen…
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function TrelloUnlinkedHint({
  canWrite,
  onLink,
}: {
  canWrite: boolean
  onLink: () => void
}) {
  return (
    <div className="p-4 text-sm text-zinc-600 dark:text-zinc-400">
      <p>Noch kein Board verknüpft. Die Datei speichert nur die Verknüpfung; Karten liegen in Trello.</p>
      {canWrite && (
        <button
          type="button"
          onClick={onLink}
          className="mt-3 rounded-md bg-[#0079bf] px-3 py-1.5 text-xs font-medium text-white"
        >
          Board verknüpfen…
        </button>
      )}
    </div>
  )
}