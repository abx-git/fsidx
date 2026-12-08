import { ExternalLink, Loader2, Trash2 } from 'lucide-react'
import type { TrelloCard, TrelloList } from '../../types/trello-api'

const fieldClass =
  'w-full rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-xs dark:border-zinc-600 dark:bg-zinc-950'
const labelClass = 'text-[10px] font-medium leading-tight text-zinc-500'

interface TrelloCardDetailFormProps {
  card: TrelloCard | null
  lists: TrelloList[]
  canWrite: boolean
  name: string
  desc: string
  dueLocal: string
  idList: string
  saving: boolean
  dirty: boolean
  error: string | null
  onNameChange: (v: string) => void
  onDescChange: (v: string) => void
  onDueChange: (v: string) => void
  onListChange: (v: string) => void
  onArchive: () => void
}

export function TrelloCardDetailForm({
  card,
  lists,
  canWrite,
  name,
  desc,
  dueLocal,
  idList,
  saving,
  dirty,
  error,
  onNameChange,
  onDescChange,
  onDueChange,
  onListChange,
  onArchive,
}: TrelloCardDetailFormProps) {
  if (!card) {
    return <p className="p-3 text-sm text-zinc-500">Karte auswählen oder neu anlegen.</p>
  }

  return (
    <div className="space-y-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-zinc-500">Kartendetails</p>
        <div className="flex items-center gap-2 text-[10px] text-zinc-500">
          {saving && (
            <span className="flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              Speichern…
            </span>
          )}
          {!saving && dirty && <span>Ungespeichert</span>}
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-[#0079bf] hover:underline"
          >
            In Trello
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      <label className="block space-y-0.5">
        <span className={labelClass}>Titel</span>
        <input
          type="text"
          value={name}
          disabled={!canWrite}
          onChange={(e) => onNameChange(e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="block space-y-0.5">
        <span className={labelClass}>Liste</span>
        <select
          value={idList}
          disabled={!canWrite}
          onChange={(e) => onListChange(e.target.value)}
          className={fieldClass}
        >
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>

      <label className="block space-y-0.5">
        <span className={labelClass}>Fällig</span>
        <input
          type="datetime-local"
          value={dueLocal}
          disabled={!canWrite}
          onChange={(e) => onDueChange(e.target.value)}
          className={fieldClass}
        />
      </label>

      <label className="block space-y-0.5">
        <span className={labelClass}>Beschreibung</span>
        <textarea
          value={desc}
          disabled={!canWrite}
          rows={6}
          onChange={(e) => onDescChange(e.target.value)}
          className={`${fieldClass} font-mono`}
        />
      </label>

      {card.labels.length > 0 && (
        <div>
          <span className={labelClass}>Labels</span>
          <p className="mt-0.5 flex flex-wrap gap-1">
            {card.labels.map((l) => (
              <span
                key={l.id}
                className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] dark:bg-zinc-700"
              >
                {l.name || l.color || 'Label'}
              </span>
            ))}
          </p>
        </div>
      )}

      {canWrite && (
        <button
          type="button"
          onClick={onArchive}
          className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline dark:text-red-400"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Karte archivieren
        </button>
      )}
    </div>
  )
}