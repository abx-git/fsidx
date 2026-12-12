import { Copy, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { copyTextToClipboard } from '../../lib/clipboard'
import { newSpickzettelId } from '../../lib/spickzettel/id'
import type { CatalogEntry, ProcedureList } from '../../lib/spickzettel/catalog'

const fieldClass =
  'w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-950'

type Props = {
  list: ProcedureList
  onChange: (list: ProcedureList) => void
}

export function SpickzettelListEditor({ list, onChange }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  const updateMeta = (patch: Partial<Pick<ProcedureList, 'name' | 'description'>>) => {
    onChange({ ...list, ...patch })
  }

  const updateEntry = (entryId: string, patch: Partial<CatalogEntry>) => {
    onChange({
      ...list,
      entries: list.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)),
    })
  }

  const addEntry = () => {
    const entry: CatalogEntry = {
      id: newSpickzettelId('entry'),
      title: 'Neuer Schritt',
      text: '',
      comment: '',
    }
    onChange({ ...list, entries: [...list.entries, entry] })
    setEditingId(entry.id)
  }

  const removeEntry = (entryId: string) => {
    onChange({ ...list, entries: list.entries.filter((e) => e.id !== entryId) })
  }

  const handleCopy = async (entry: CatalogEntry) => {
    if (!entry.text.trim()) return
    try {
      await copyTextToClipboard(entry.text)
      setCopiedId(entry.id)
      window.setTimeout(() => setCopiedId(null), 2000)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div className="space-y-3">
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Liste
          <input
            value={list.name}
            onChange={(e) => updateMeta({ name: e.target.value })}
            className={`${fieldClass} mt-1 font-semibold`}
          />
        </label>
        <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Beschreibung
          <textarea
            value={list.description}
            onChange={(e) => updateMeta({ description: e.target.value })}
            rows={2}
            className={`${fieldClass} mt-1`}
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-zinc-500">{list.entries.length} Einträge</p>
        <button
          type="button"
          onClick={addEntry}
          className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Eintrag
        </button>
      </div>

      <ul className="space-y-3">
        {list.entries.length === 0 && (
          <li className="rounded-lg border border-dashed border-zinc-300 px-3 py-8 text-center text-xs text-zinc-500 dark:border-zinc-600">
            Noch keine Schritte.
          </li>
        )}
        {list.entries.map((entry) => (
          <li
            key={entry.id}
            className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900/50"
          >
            {editingId === entry.id ? (
              <EntryForm
                entry={entry}
                onSave={(patch) => {
                  updateEntry(entry.id, patch)
                  setEditingId(null)
                }}
                onCancel={() => setEditingId(null)}
              />
            ) : (
              <EntryRow
                entry={entry}
                copied={copiedId === entry.id}
                onCopy={() => void handleCopy(entry)}
                onEdit={() => setEditingId(entry.id)}
                onDelete={() => removeEntry(entry.id)}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function EntryRow({
  entry,
  copied,
  onCopy,
  onEdit,
  onDelete,
}: {
  entry: CatalogEntry
  copied: boolean
  onCopy: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-sm font-semibold">{entry.title}</h3>
        <div className="flex gap-1">
          <button
            type="button"
            disabled={!entry.text.trim()}
            onClick={onCopy}
            className="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-0.5 text-[11px] dark:border-zinc-600"
          >
            <Copy className="h-3 w-3" />
            {copied ? 'Kopiert' : 'Kopieren'}
          </button>
          <button type="button" onClick={onEdit} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onDelete} className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Trash2 className="h-3.5 w-3.5 text-red-600" />
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="block w-full rounded-lg bg-zinc-100 px-3 py-2 text-left font-mono text-xs leading-relaxed hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
      >
        {entry.text || <span className="text-zinc-500 italic">Kein Text</span>}
      </button>
      {entry.comment ? <p className="text-xs text-zinc-500">{entry.comment}</p> : null}
    </div>
  )
}

function EntryForm({
  entry,
  onSave,
  onCancel,
}: {
  entry: CatalogEntry
  onSave: (patch: Partial<CatalogEntry>) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(entry.title)
  const [text, setText] = useState(entry.text)
  const [comment, setComment] = useState(entry.comment)

  return (
    <div className="space-y-2">
      <input value={title} onChange={(e) => setTitle(e.target.value)} className={fieldClass} placeholder="Titel" />
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={`${fieldClass} font-mono text-xs`}
        rows={3}
        placeholder="Befehl / Text"
      />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className={fieldClass}
        rows={2}
        placeholder="Kommentar"
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-zinc-300 px-2 py-1 text-xs dark:border-zinc-600">
          Abbrechen
        </button>
        <button
          type="button"
          onClick={() => onSave({ title: title.trim() || 'Ohne Titel', text, comment })}
          className="rounded-lg bg-zinc-900 px-2 py-1 text-xs text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Speichern
        </button>
      </div>
    </div>
  )
}