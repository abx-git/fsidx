import { useEffect } from 'react'
import { ArrowLeft, Code2, Columns2, Eye, Loader2 } from 'lucide-react'
import type { HtmlViewMode } from '../../hooks/useHtmlDocument'

interface HtmlEditorProps {
  fileName: string
  filePath: string
  content: string
  onChange: (value: string) => void
  viewMode: HtmlViewMode
  onViewModeChange: (mode: HtmlViewMode) => void
  loading: boolean
  error: string | null
  onClose: () => void
  showBackButton?: boolean
  fillHeight?: boolean
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  selectionRevision?: number
}

function HtmlPreviewFrame({ content }: { content: string }) {
  return (
    <iframe
      title="HTML-Vorschau"
      sandbox=""
      srcDoc={content}
      className="min-h-[min(70vh,800px)] w-full flex-1 border-0 bg-white"
    />
  )
}

export function HtmlEditor({
  fileName,
  filePath,
  content,
  onChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onClose,
  showBackButton = true,
  fillHeight = false,
  canWrite = false,
  saving = false,
  saveError,
  selectionRevision = 0,
}: HtmlEditorProps) {
  useEffect(() => {
    if (!canWrite && viewMode === 'split') onViewModeChange('preview')
  }, [canWrite, viewMode, onViewModeChange])

  useEffect(() => {
    if (selectionRevision > 0) onViewModeChange('preview')
  }, [selectionRevision, onViewModeChange])

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
      active
        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
    }`

  const sourcePane = (
    <textarea
      value={content}
      onChange={(e) => onChange(e.target.value)}
      readOnly={!canWrite}
      spellCheck={false}
      className="m-0 min-h-[min(70vh,800px)] w-full flex-1 resize-y border-0 bg-zinc-50 p-4 font-mono text-sm leading-relaxed text-zinc-900 outline-none dark:bg-zinc-900 dark:text-zinc-100"
      aria-label="HTML-Quelltext"
    />
  )

  return (
    <section
      className={`flex flex-col ${
        fillHeight ? 'h-full min-h-0' : 'min-h-[min(100vh,900px)]'
      }`}
    >
      <header
        className={`z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-white/95 shadow-sm backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/95 ${
          fillHeight ? 'px-2 py-1.5' : 'sticky top-0 px-3 py-2'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {showBackButton && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Zurück
            </button>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{fileName}</p>
            <p className="truncate text-[11px] text-zinc-500" title={filePath}>
              {filePath}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canWrite && saving && (
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
              <Loader2 className="h-3 w-3 animate-spin" />
              Speichern…
            </span>
          )}
          <div
            className="inline-flex rounded-lg border border-zinc-300 p-0.5 dark:border-zinc-600"
            role="tablist"
            aria-label="HTML-Ansicht"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'preview'}
              className={tabClass(viewMode === 'preview')}
              onClick={() => onViewModeChange('preview')}
            >
              <Eye className="h-3.5 w-3.5" />
              Vorschau
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'edit'}
              className={tabClass(viewMode === 'edit')}
              onClick={() => onViewModeChange('edit')}
              title={canWrite ? 'Quelltext bearbeiten' : 'Nur Lesen'}
            >
              <Code2 className="h-3.5 w-3.5" />
              Quelltext
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'split'}
              disabled={!canWrite}
              className={tabClass(viewMode === 'split')}
              onClick={() => onViewModeChange('split')}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Geteilt
            </button>
          </div>
        </div>
      </header>

      {saveError && (
        <p className="shrink-0 border-b border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40">
          {saveError}
        </p>
      )}

      {loading && (
        <p className="flex items-center gap-2 px-4 py-6 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Laden…
        </p>
      )}
      {error && !loading && (
        <p className="px-4 py-6 text-sm text-red-700 dark:text-red-300">{error}</p>
      )}

      {!loading && !error && (
        <div className="flex min-h-0 flex-1 flex-col">
          {viewMode === 'preview' && (
            <div className="flex min-h-0 flex-1 flex-col overflow-auto p-2 md:p-3">
              <p className="mb-2 text-[11px] text-zinc-500">
                Gerenderte HTML-Vorschau (Sandbox ohne JavaScript). Relative Links zu anderen Dateien
                können eingeschränkt sein.
              </p>
              <HtmlPreviewFrame content={content} />
            </div>
          )}
          {viewMode === 'edit' && (
            <div className="flex min-h-0 flex-1 flex-col overflow-auto">{sourcePane}</div>
          )}
          {viewMode === 'split' && (
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-0 overflow-hidden lg:grid-cols-2">
              <div className="min-h-0 overflow-auto border-b border-zinc-200 dark:border-zinc-800 lg:border-b-0 lg:border-r">
                {sourcePane}
              </div>
              <div className="flex min-h-0 flex-col overflow-auto p-2">
                <HtmlPreviewFrame content={content} />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}