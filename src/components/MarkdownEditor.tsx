import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MarkdownImagePickerDialog } from './markdown/MarkdownImagePickerDialog'
import {
  ArrowLeft,
  Download,
  Eye,
  FileDown,
  Loader2,
  Pencil,
  Presentation,
  SquarePen,
} from 'lucide-react'
import { scrollContainerToSourceLine, sourceRangeFromPreviewClick } from '../lib/markdown-view-click'
import type { FileSourceStore } from '../lib/file-sources'
import type { MarkdownViewMode } from '../hooks/useMarkdownDocument'
import { isTaskFilePath } from '../lib/et2/paths'
import { MarkdownContent } from './markdown/MarkdownContent'
import { MarkdownRichDocumentEditor } from './markdown/MarkdownRichDocumentEditor'
import { MarkdownTextareaWithToolbar } from './markdown/MarkdownTextareaWithToolbar'
import { MarkdownPdfExportDialog } from './markdown/MarkdownPdfExportDialog'
import { MarkdownPresentation } from './markdown/MarkdownPresentation'
import type { MarkdownPdfExportSettings } from '../lib/markdown-pdf-export-settings'
import { loadMarkdownPdfExportModule } from '../lib/load-markdown-pdf-export'

const SCROLL_ANCHOR_PX = 96

interface MarkdownEditorProps {
  fileName: string
  filePath: string
  content: string
  onChange: (value: string) => void
  viewMode: MarkdownViewMode
  onViewModeChange: (mode: MarkdownViewMode) => void
  loading: boolean
  error: string | null
  onClose: () => void
  showBackButton?: boolean
  fillHeight?: boolean
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  fileSources: FileSourceStore | null
  indexedPaths?: string[]
  selectionRevision?: number
}

const NON_EDIT_ACTIVATE_SEL =
  'a, button, input, textarea, [contenteditable="true"]'

export function MarkdownEditor({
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
  fileSources,
  indexedPaths = [],
  selectionRevision = 0,
}: MarkdownEditorProps) {
  const viewScrollRef = useRef<HTMLDivElement>(null)
  const previewArticleRef = useRef<HTMLElement>(null)
  const richEditorRef = useRef<HTMLDivElement>(null)
  const [viewHighlightLine, setViewHighlightLine] = useState<number | null>(null)
  const [pdfExporting, setPdfExporting] = useState(false)
  const [pdfExportError, setPdfExportError] = useState<string | null>(null)
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false)
  const [imagePickerOpen, setImagePickerOpen] = useState(false)
  const imagePickResolveRef = useRef<((ref: string | null) => void) | null>(null)

  const canPickWorkspaceImages =
    indexedPaths.length > 0 ||
    (fileSources?.kind === 'handles' && typeof window.showOpenFilePicker === 'function')

  const pickMarkdownImageRef = useCallback((): Promise<string | null> => {
    if (!canPickWorkspaceImages) return Promise.resolve(null)
    return new Promise((resolve) => {
      imagePickResolveRef.current = resolve
      setImagePickerOpen(true)
    })
  }, [canPickWorkspaceImages])

  const closeImagePicker = useCallback((ref: string | null) => {
    setImagePickerOpen(false)
    const resolve = imagePickResolveRef.current
    imagePickResolveRef.current = null
    resolve?.(ref)
  }, [])

  useEffect(() => {
    if (!canWrite && viewMode !== 'view' && viewMode !== 'presentation') onViewModeChange('view')
  }, [canWrite, viewMode, onViewModeChange])

  const selectionRevisionRef = useRef(selectionRevision)
  useEffect(() => {
    if (selectionRevision === selectionRevisionRef.current) return
    selectionRevisionRef.current = selectionRevision
    if (selectionRevision <= 0) return
    onViewModeChange('view')
  }, [selectionRevision, onViewModeChange])

  useEffect(() => {
    setViewHighlightLine(null)
  }, [filePath])

  const handlePreviewClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!canWrite || e.detail !== 1 || viewMode !== 'view') return
      const target = e.target as HTMLElement
      if (target.closest(NON_EDIT_ACTIVATE_SEL)) return
      const article = previewArticleRef.current
      if (!article) return
      const range = sourceRangeFromPreviewClick(content, article, e.clientX, e.clientY)
      setViewHighlightLine(range.line)
    },
    [canWrite, viewMode, content],
  )

  const handlePreviewDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!canWrite || viewMode !== 'view') return
      const target = e.target as HTMLElement
      if (target.closest(NON_EDIT_ACTIVATE_SEL)) return
      e.preventDefault()
      onViewModeChange('rich')
    },
    [canWrite, viewMode, onViewModeChange],
  )

  useLayoutEffect(() => {
    if (viewMode !== 'view' || viewHighlightLine == null) return
    const scrollEl = viewScrollRef.current
    const article = previewArticleRef.current
    if (!scrollEl || !article) return

    const apply = () =>
      scrollContainerToSourceLine(scrollEl, article, viewHighlightLine, SCROLL_ANCHOR_PX)

    apply()
    const id = requestAnimationFrame(() => {
      apply()
      requestAnimationFrame(apply)
    })
    const t = window.setTimeout(apply, 60)
    return () => {
      cancelAnimationFrame(id)
      window.clearTimeout(t)
    }
  }, [viewMode, viewHighlightLine, content])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewHighlightLine(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const downloadEdited = () => {
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
  }

  const runPdfExport = useCallback(
    async (settings: MarkdownPdfExportSettings) => {
      if (!content.trim() || pdfExporting) return
      setPdfExportError(null)
      setPdfExporting(true)
      try {
        const liveArticle =
          viewMode === 'view'
            ? previewArticleRef.current
            : viewMode === 'rich'
              ? richEditorRef.current
              : null
        const { exportMarkdownPreviewToPdf } = await loadMarkdownPdfExportModule()
        await exportMarkdownPreviewToPdf({
          content,
          fileName,
          docPath: filePath,
          fileSources,
          liveArticle,
          settings,
        })
        setPdfDialogOpen(false)
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'PDF-Export fehlgeschlagen.'
        console.error('[pdf-export]', err)
        setPdfExportError(message)
      } finally {
        setPdfExporting(false)
      }
    },
    [content, pdfExporting, fileName, filePath, fileSources, viewMode],
  )

  const openPdfExportDialog = useCallback(() => {
    if (!content.trim()) return
    setPdfExportError(null)
    setPdfDialogOpen(true)
  }, [content])

  const previewPane = (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={viewScrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <article
          ref={previewArticleRef}
          className={`markdown-preview mx-auto max-w-3xl px-4 py-6 text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 ${
            canWrite ? 'md-preview-linked' : ''
          }`}
          title={canWrite ? 'Doppelklick: Bearbeiten' : undefined}
          onClick={canWrite ? handlePreviewClick : undefined}
          onDoubleClick={canWrite ? handlePreviewDoubleClick : undefined}
        >
          {content.trim() ? (
            <MarkdownContent
              content={content}
              docPath={filePath}
              fileSources={fileSources}
              highlightSourceLine={viewHighlightLine}
            />
          ) : (
            <p className="text-sm text-zinc-400">
              {canWrite
                ? 'Leer — Tab Bearbeiten, Quelltext oder Doppelklick.'
                : 'Kein Inhalt.'}
            </p>
          )}
        </article>
      </div>
    </div>
  )

  return (
    <section className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-950">
      <MarkdownPdfExportDialog
        open={pdfDialogOpen}
        exporting={pdfExporting}
        onClose={() => {
          if (!pdfExporting) setPdfDialogOpen(false)
        }}
        onExport={(settings) => void runPdfExport(settings)}
      />
      <MarkdownImagePickerDialog
        open={imagePickerOpen}
        docPath={filePath}
        indexedPaths={indexedPaths}
        fileSources={fileSources}
        onClose={() => closeImagePicker(null)}
        onSelect={(markdownRef) => closeImagePicker(markdownRef)}
      />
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
          <div className="min-w-0 text-left">
            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{fileName}</p>
            {isTaskFilePath(filePath) ? (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                Legacy-Aufgabe — nur Beschreibungstext (ohne YAML)
              </p>
            ) : (
              <p className="truncate text-[11px] text-zinc-500" title={filePath}>
                {filePath}
              </p>
            )}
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
            aria-label="Markdown-Ansicht"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'view'}
              onClick={() => {
                setViewHighlightLine(null)
                onViewModeChange('view')
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === 'view'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Vorschau
            </button>
            {canWrite && (
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'rich'}
                onClick={() => onViewModeChange('rich')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'rich'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
                title="Direkt formatieren wie in einem Textprozessor"
              >
                <SquarePen className="h-3.5 w-3.5" />
                Bearbeiten
              </button>
            )}
            {canWrite && (
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'edit'}
                onClick={() => {
                  setViewHighlightLine(null)
                  onViewModeChange('edit')
                }}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'edit'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
                title="Markdown-Quelltext mit Toolbar"
              >
                <Pencil className="h-3.5 w-3.5" />
                Quelltext
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setViewHighlightLine(null)
              onViewModeChange('presentation')
            }}
            disabled={!content.trim()}
            title="Folien (Trenner: Zeile mit nur ---)"
            aria-pressed={viewMode === 'presentation'}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs disabled:opacity-50 dark:border-zinc-600 ${
              viewMode === 'presentation'
                ? 'border-violet-500 bg-violet-50 text-violet-900 dark:border-violet-500 dark:bg-violet-950/50 dark:text-violet-100'
                : 'border-zinc-300 text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            Folien
          </button>
          <button
            type="button"
            onClick={openPdfExportDialog}
            disabled={!content.trim() || pdfExporting}
            title="Gerenderte Vorschau als PDF (A4)"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs disabled:opacity-50 dark:border-zinc-600"
          >
            {pdfExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <FileDown className="h-3.5 w-3.5" aria-hidden />
            )}
            PDF
          </button>
          <button
            type="button"
            onClick={downloadEdited}
            disabled={!content}
            title="Markdown-Quelltext herunterladen"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 px-2 py-1 text-xs disabled:opacity-50 dark:border-zinc-600"
          >
            <Download className="h-3.5 w-3.5" />
            .md
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {saveError && (
          <p className="mx-4 mt-2 shrink-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
            {saveError}
          </p>
        )}
        {loading && (
          <p
            className="mx-4 mt-2 shrink-0 text-center text-[11px] text-zinc-500"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="mr-1 inline h-3 w-3 animate-spin" aria-hidden />
            Datei wird von der Platte gelesen — kein Zeitlimit; Inhalt und Entwurf bleiben sichtbar.
          </p>
        )}
        {error && (
          <p className="mx-4 mt-2 shrink-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            {error}
          </p>
        )}
        {pdfExportError && (
          <p
            role="alert"
            className="mx-4 mt-2 shrink-0 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/50 dark:text-red-100"
          >
            PDF-Export: {pdfExportError}
          </p>
        )}
        {!error && canWrite && viewMode === 'view' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Nur Lesen. <span className="font-medium">Doppelklick</span>, Tab{' '}
            <span className="font-medium">Bearbeiten</span> oder{' '}
            <span className="font-medium">Quelltext</span>.
          </p>
        )}
        {!error && canWrite && viewMode === 'rich' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-sky-200/80 bg-sky-50/90 px-4 py-1.5 text-center text-[11px] leading-snug text-sky-950 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100">
            Direkt tippen und formatieren — Toolbar oben. Tab{' '}
            <span className="font-medium">Quelltext</span> für Roh-Markdown.
          </p>
        )}
        {!error && canWrite && viewMode === 'edit' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Markdown-Quelltext — Toolbar formatiert die Auswahl. Tab{' '}
            <span className="font-medium">Vorschau</span> zum Lesen.
          </p>
        )}
        {!error && !canWrite && !loading && viewMode === 'view' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Bearbeiten nur mit <span className="font-medium">Schreibzugriff</span>.
          </p>
        )}
        {viewMode === 'view' && previewPane}
        {viewMode === 'edit' && canWrite && (
          <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-3 py-2">
            <MarkdownTextareaWithToolbar
              value={content}
              onChange={onChange}
              disabled={!canWrite}
              placeholder="Markdown…"
              stickyToolbar
              onPickImage={canPickWorkspaceImages ? pickMarkdownImageRef : undefined}
            />
          </div>
        )}
        {viewMode === 'rich' && canWrite && (
          <MarkdownRichDocumentEditor
            content={content}
            onChange={onChange}
            filePath={filePath}
            fileSources={fileSources}
            editorRef={richEditorRef}
            onPickImage={canPickWorkspaceImages ? pickMarkdownImageRef : undefined}
          />
        )}
        {viewMode === 'presentation' && !error && (
          <MarkdownPresentation
            content={content}
            docPath={filePath}
            fileSources={fileSources}
            onExit={() => onViewModeChange('view')}
          />
        )}
      </div>
    </section>
  )
}