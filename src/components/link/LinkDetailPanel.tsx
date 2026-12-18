import { ExternalLink, Link2, Loader2 } from 'lucide-react'
import type { FsidxLinkFile, FsidxLinkOpenIn } from '../../types/link-file'
import { parseLinkInput } from '../../lib/link/parse-link-input'

interface LinkDetailPanelProps {
  linkPath: string
  fileName: string
  doc: FsidxLinkFile | null
  loading: boolean
  loadError: string | null
  canWrite: boolean
  saving?: boolean
  saveError?: string | null
  onChange: (patch: Partial<FsidxLinkFile>) => void
  onSave: () => void
  onOpenPreview: () => void
}

export function LinkDetailPanel({
  linkPath,
  fileName,
  doc,
  loading,
  loadError,
  canWrite,
  saving,
  saveError,
  onChange,
  onSave,
  onOpenPreview,
}: LinkDetailPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <div className="shrink-0 border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-900 dark:text-violet-200">
              <Link2 className="h-4 w-4" />
              Web-Link
            </p>
            <p className="truncate font-mono text-[10px] text-zinc-500" title={linkPath}>
              {fileName}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPreview}
            disabled={!doc?.url}
            className="shrink-0 rounded-md bg-violet-800 px-2 py-1 text-[11px] font-medium text-white hover:bg-violet-700 disabled:opacity-40"
          >
            Vorschau
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {loading && (
          <p className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Lädt…
          </p>
        )}
        {loadError && <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>}
        {doc && !loading && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              onSave()
            }}
          >
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Titel
              <input
                type="text"
                value={doc.title}
                disabled={!canWrite}
                onChange={(e) => onChange({ title: e.target.value })}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-900"
              />
            </label>
            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                Öffnen als
              </legend>
              <div className="flex flex-col gap-1 text-xs text-zinc-700 dark:text-zinc-300">
                {(
                  [
                    { value: 'iframe' as const, label: 'Eingebettete Vorschau (Iframe)' },
                    { value: 'tab' as const, label: 'Neuer Browser-Tab' },
                  ] as Array<{ value: FsidxLinkOpenIn; label: string }>
                ).map((opt) => (
                  <label key={opt.value} className="flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="link-open-in"
                      className="accent-violet-700"
                      disabled={!canWrite}
                      checked={(doc.openIn ?? 'iframe') === opt.value}
                      onChange={() => onChange({ openIn: opt.value })}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              URL
              <input
                type="url"
                inputMode="url"
                value={doc.url}
                disabled={!canWrite}
                onChange={(e) => onChange({ url: e.target.value })}
                onPaste={(e) => {
                  if (!canWrite) return
                  const text = e.clipboardData.getData('text')
                  const parsed = parseLinkInput(text)
                  if (!parsed) return
                  const onlyUrl = text.trim() === parsed.url || /^https?:\/\//i.test(text.trim())
                  if (onlyUrl && !text.includes('\n') && !text.includes('[')) return
                  e.preventDefault()
                  onChange({
                    title: parsed.title,
                    url: parsed.url,
                    note: parsed.note || doc.note,
                    openIn: parsed.openIn,
                  })
                }}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-900"
              />
              <span className="mt-0.5 block text-[10px] font-normal text-zinc-400">
                Titel + URL einfügen (Markdown oder Zeilen) wird automatisch aufgeteilt.
              </span>
            </label>
            {doc.url && (
              <a
                href={doc.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-violet-800 underline dark:text-violet-300"
              >
                <ExternalLink className="h-3 w-3" />
                Ziel im Browser
              </a>
            )}
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Notiz
              <textarea
                rows={3}
                value={doc.note ?? ''}
                disabled={!canWrite}
                onChange={(e) => onChange({ note: e.target.value })}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-900"
              />
            </label>
            {canWrite && (
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                {saving ? 'Speichert…' : 'Speichern'}
              </button>
            )}
            {saveError && (
              <p className="text-xs text-red-600 dark:text-red-400">{saveError}</p>
            )}
          </form>
        )}
      </div>
    </div>
  )
}