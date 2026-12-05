import { useEffect, useState } from 'react'
import {
  DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS,
  type MarkdownPdfExportSettings,
} from '../../lib/markdown-pdf-export-settings'

type Props = {
  open: boolean
  exporting?: boolean
  onClose: () => void
  onExport: (settings: MarkdownPdfExportSettings) => void
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function MarkdownPdfExportDialog({ open, exporting = false, onClose, onExport }: Props) {
  const [draft, setDraft] = useState<MarkdownPdfExportSettings>(DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS)

  useEffect(() => {
    if (open) setDraft({ ...DEFAULT_MARKDOWN_PDF_EXPORT_SETTINGS })
  }, [open])

  if (!open) return null

  const setNum = (key: keyof MarkdownPdfExportSettings, value: string, min: number, max: number) => {
    const n = Number.parseFloat(value)
    if (!Number.isFinite(n)) return
    setDraft((d) => ({ ...d, [key]: clamp(n, min, max) }))
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal
      aria-labelledby="pdf-export-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !exporting) onClose()
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-4 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
        <h2 id="pdf-export-dialog-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          PDF exportieren
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          A4 Hochformat — gerenderte Vorschau, keine Roh-Markdown-Zeilen.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Schriftgröße (Fließtext, pt)
            <input
              type="number"
              min={8}
              max={18}
              step={0.25}
              value={draft.fontSizePt}
              disabled={exporting}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-sm dark:border-zinc-600 dark:bg-zinc-950"
              onChange={(e) => setNum('fontSizePt', e.target.value, 8, 18)}
            />
          </label>

          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="col-span-2 mb-1 text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Ränder (mm)
            </legend>
            {(
              [
                ['marginTopMm', 'Oben'],
                ['marginRightMm', 'Rechts'],
                ['marginBottomMm', 'Unten'],
                ['marginLeftMm', 'Links'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {label}
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={1}
                  value={draft[key]}
                  disabled={exporting}
                  className="mt-0.5 w-full rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:border-zinc-600 dark:bg-zinc-950"
                  onChange={(e) => setNum(key, e.target.value, 0, 40)}
                />
              </label>
            ))}
          </fieldset>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={exporting}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-600"
            onClick={onClose}
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={exporting}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
            onClick={() => onExport(draft)}
          >
            {exporting ? 'PDF wird erstellt…' : 'PDF erstellen'}
          </button>
        </div>
      </div>
    </div>
  )
}