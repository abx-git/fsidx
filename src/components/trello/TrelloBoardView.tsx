import { Plus } from 'lucide-react'
import type { TrelloCard, TrelloList } from '../../types/trello-api'
import { TrelloCardList } from './TrelloCardList'

interface TrelloBoardViewProps {
  lists: TrelloList[]
  cardsByListId: Map<string, TrelloCard[]>
  selectedCardId: string | null
  canWrite: boolean
  onSelectCard: (cardId: string) => void
  onAddCard: (listId: string) => void
}

export function TrelloBoardView({
  lists,
  cardsByListId,
  selectedCardId,
  canWrite,
  onSelectCard,
  onAddCard,
}: TrelloBoardViewProps) {
  if (lists.length === 0) {
    return (
      <p className="p-3 text-sm text-zinc-500">Keine Listen auf diesem Board (oder noch nicht geladen).</p>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 gap-2 overflow-x-auto p-2">
      {lists.map((list) => {
        const cards = cardsByListId.get(list.id) ?? []
        return (
          <section
            key={list.id}
            className="flex w-[200px] shrink-0 flex-col rounded-md border border-zinc-200 bg-zinc-50/80 dark:border-zinc-700 dark:bg-zinc-900/50"
          >
            <header className="border-b border-zinc-200 px-2 py-1.5 dark:border-zinc-700">
              <h3 className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200">{list.name}</h3>
              <p className="text-[10px] text-zinc-500">{cards.length} Karten</p>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
              <TrelloCardList
                cards={cards}
                selectedCardId={selectedCardId}
                onSelectCard={onSelectCard}
              />
            </div>
            {canWrite && (
              <button
                type="button"
                onClick={() => onAddCard(list.id)}
                className="m-1.5 flex items-center justify-center gap-1 rounded border border-dashed border-zinc-300 py-1 text-[10px] text-zinc-600 hover:bg-white dark:border-zinc-600 dark:hover:bg-zinc-800"
              >
                <Plus className="h-3 w-3" />
                Karte
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}