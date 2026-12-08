import type { TrelloCard } from '../../types/trello-api'

interface TrelloCardListProps {
  cards: TrelloCard[]
  selectedCardId: string | null
  onSelectCard: (cardId: string) => void
}

export function TrelloCardList({ cards, selectedCardId, onSelectCard }: TrelloCardListProps) {
  if (cards.length === 0) {
    return <p className="px-1 py-2 text-[11px] text-zinc-500">Keine Karten</p>
  }

  return (
    <ul className="space-y-1">
      {cards.map((card) => {
        const selected = card.id === selectedCardId
        return (
          <li key={card.id}>
            <button
              type="button"
              onClick={() => onSelectCard(card.id)}
              className={`w-full rounded-md border px-2 py-1.5 text-left text-xs transition ${
                selected
                  ? 'border-[#0079bf] bg-sky-50 dark:border-sky-700 dark:bg-sky-950/30'
                  : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600'
              }`}
            >
              <span className="line-clamp-2 font-medium text-zinc-900 dark:text-zinc-100">{card.name}</span>
              {card.labels.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-0.5">
                  {card.labels.map((l) => (
                    <span
                      key={l.id}
                      className="rounded px-1 text-[9px] text-zinc-700 dark:text-zinc-300"
                      style={{
                        backgroundColor: l.color ? `var(--tw-prose-invert)` : undefined,
                      }}
                      title={l.name}
                    >
                      {l.name || l.color || '•'}
                    </span>
                  ))}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}