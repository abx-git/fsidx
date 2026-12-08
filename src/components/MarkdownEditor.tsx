import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Columns2,
  Download,
  Eye,
  FileDown,
  Loader2,
  Pencil,
  Presentation,
  SquarePen,
} from 'lucide-react'
import {
  lineNumberAtOffset,
  scrollContainerToSourceLine,
  sourceRangeFromPreviewClick,
} from '../lib/markdown-view-click'
import type { FileSourceStore } from '../lib/file-sources'
import type { MarkdownViewMode } from '../hooks/useMarkdownDocument'
import { useMarkdownPreviewBlockEdit } from '../hooks/useMarkdownPreviewBlockEdit'
import { isTaskFilePath } from '../lib/et2/paths'
import type { MarkdownFormatAction } from '../lib/markdown-format-actions'
import { runMarkdownFormatAction } from '../lib/markdown-format-actions'
import { MarkdownContent } from './markdown/MarkdownContent'
import {
  MarkdownFormatContextMenu,
  type MarkdownFormatMenuState,
} from './markdown/MarkdownFormatContextMenu'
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
  /** Erhöhen, wenn dieselbe Datei erneut gewählt wurde (Inline-Edit beenden). */
  selectionRevision?: number
}

const NON_EDIT_ACTIVATE_SEL =
  'a, button, input, textarea, [data-md-no-inline-edit]'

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
  selectionRevision = 0,
}: MarkdownEditorProps) {
  const viewScrollRef = useRef<HTMLDivElement>(null)
  const previewArticleRef = useRef<HTMLElement>(null)
  const [editFocus, setEditFocus] = useState<{ start: number; end: number; line: number } | null>(
    null,
  )
  const [viewHighlightLine, setViewHighlightLine] = useState<number | null>(null)
  const [inlineEditHint, setInlineEditHint] = useState<string | null>(null)
  const [formatMenu, setFormatMenu] = useState<MarkdownFormatMenuState>(null)
  const [pdfExporting, setPdfExporting] = useState(false)
  const [pdfExportError, setPdfExportError] = useState<string | null>(null)
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false)
  const [splitPreviewContent, setSplitPreviewContent] = useState(content)

  useEffect(() => {
    setSplitPreviewContent(content)
  }, [filePath])

  useEffect(() => {
    if (viewMode !== 'split') {
      setSplitPreviewContent(content)
      return
    }
    const id = window.setTimeout(() => setSplitPreviewContent(content), 220)
    return () => window.clearTimeout(id)
  }, [content, viewMode])
  const formatCtxRef = useRef<{
    block?: HTMLElement
    textarea?: HTMLTextAreaElement
    clientX: number
    clientY: number
  } | null>(null)

  const {
    blockEditProps,
    markdownContentSource,
    blockEdits,
    openBlockFromElement,
    openEmptyDocument,
    clearBlockEdits,
    getExportMarkdownSource,
    applyFormatToSession,
    applyFormatFromPreview,
  } = useMarkdownPreviewBlockEdit({
    content,
    onChange,
    filePath,
    canWrite,
    viewMode,
    previewArticleRef,
    fileSources,
    onInlineEditBlocked: setInlineEditHint,
  })

  useEffect(() => {
    if (!canWrite && viewMode !== 'view' && viewMode !== 'presentation') onViewModeChange('view')
  }, [canWrite, viewMode, onViewModeChange])

  const selectionRevisionRef = useRef(selectionRevision)
  useEffect(() => {
    if (selectionRevision === selectionRevisionRef.current) return
    selectionRevisionRef.current = selectionRevision
    if (selectionRevision <= 0) return
    clearBlockEdits()
    onViewModeChange('view')
  }, [selectionRevision, clearBlockEdits, onViewModeChange])

  useEffect(() => {
    setEditFocus(null)
    setViewHighlightLine(null)
  }, [filePath])

  const jumpFromPreview = useCallback(
    (clientX: number, clientY: number) => {
      const article = previewArticleRef.current
      if (!article || !canWrite) return
      const range = sourceRangeFromPreviewClick(content, article, clientX, clientY)
      setViewHighlightLine(range.line)
      setEditFocus({ start: range.start, end: range.end, line: range.line })
    },
    [canWrite, content],
  )

  const activateInlinePreviewAt = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!canWrite || viewMode !== 'rich') return
      const target = e.target as HTMLElement
      if (target.closest(NON_EDIT_ACTIVATE_SEL)) return
      if (target.closest('textarea[data-md-session-id]')) return
      if (e.type === 'mousedown' || (e.type === 'click' && e.detail === 1)) {
        const sel = document.getSelection()
        if (sel && !sel.isCollapsed) return
      }

      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const block = hit?.closest('[data-md-source-start]') as HTMLElement | null
      if (block && e.currentTarget.contains(block)) {
        e.preventDefault()
        setViewHighlightLine(null)
        void openBlockFromElement(block, e.clientX, e.clientY)
        return
      }
      if (!content.trim()) {
        openEmptyDocument()
      }
    },
    [canWrite, viewMode, content, openBlockFromElement, openEmptyDocument],
  )

  const openRichBlockAtPointer = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const hit = document.elementFromPoint(e.clientX, e.clientY)
      const block = hit?.closest('[data-md-source-start]') as HTMLElement | null
      setViewHighlightLine(null)
      if (block && e.currentTarget.contains(block)) {
        void openBlockFromElement(block, e.clientX, e.clientY)
        return
      }
      if (!content.trim()) {
        openEmptyDocument()
      }
    },
    [content, openBlockFromElement, openEmptyDocument],
  )

  const handlePreviewClick = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!canWrite || e.detail !== 1) return
      if (viewMode !== 'view' && viewMode !== 'split') return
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
      if (!canWrite) return
      const target = e.target as HTMLElement
      if (target.closest(NON_EDIT_ACTIVATE_SEL)) return
      e.preventDefault()
      if (viewMode === 'view') {
        onViewModeChange('rich')
        requestAnimationFrame(() => openRichBlockAtPointer(e))
        return
      }
      if (viewMode === 'rich') {
        activateInlinePreviewAt(e)
        return
      }
      if (viewMode === 'split') {
        jumpFromPreview(e.clientX, e.clientY)
      }
    },
    [
      canWrite,
      viewMode,
      onViewModeChange,
      openRichBlockAtPointer,
      activateInlinePreviewAt,
      jumpFromPreview,
    ],
  )

  const openRichAtEmptyDocument = useCallback(() => {
    if (!canWrite) return
    onViewModeChange('rich')
    openEmptyDocument()
  }, [canWrite, onViewModeChange, openEmptyDocument])

  const returnToViewAtCaret = useCallback(
    (caret: number) => {
      const line = lineNumberAtOffset(content, caret)
      setEditFocus(null)
      setViewHighlightLine(line)
      clearBlockEdits()
      onViewModeChange('view')
    },
    [content, onViewModeChange, clearBlockEdits],
  )

  const handleEscapeAt = useCallback(
    (caret: number) => {
      if (viewMode === 'edit') {
        returnToViewAtCaret(caret)
        return
      }
      if (viewMode === 'split') {
        setViewHighlightLine(lineNumberAtOffset(content, caret))
      }
    },
    [content, returnToViewAtCaret, viewMode],
  )

  const syncHighlightFromCaret = useCallback(
    (line: number) => {
      if (viewMode === 'split') setViewHighlightLine(line)
    },
    [viewMode],
  )

  useLayoutEffect(() => {
    if ((viewMode !== 'view' && viewMode !== 'split' && viewMode !== 'rich') || viewHighlightLine == null)
      return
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
    if (viewMode === 'edit') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setViewHighlightLine(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [viewMode])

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
        if (canWrite) clearBlockEdits()
        const source = canWrite ? getExportMarkdownSource() : content
        const liveArticle = viewMode !== 'edit' ? previewArticleRef.current : null
        const { exportMarkdownPreviewToPdf } = await loadMarkdownPdfExportModule()
        await exportMarkdownPreviewToPdf({
          content: source,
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
    [
      content,
      pdfExporting,
      canWrite,
      clearBlockEdits,
      getExportMarkdownSource,
      fileName,
      filePath,
      fileSources,
      viewMode,
    ],
  )

  const openPdfExportDialog = useCallback(() => {
    if (!content.trim()) return
    setPdfExportError(null)
    setPdfDialogOpen(true)
  }, [content])

  const showSource = canWrite && (viewMode === 'edit' || viewMode === 'split')
  const previewAllowsInline = canWrite && viewMode === 'rich'

  const handlePreviewContextMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (!canWrite || viewMode !== 'rich') return
      const target = e.target as HTMLElement
      if (target.closest('a, button, [data-md-no-inline-edit]')) return
      e.preventDefault()
      const ta = target.closest('textarea[data-md-session-id]') as HTMLTextAreaElement | null
      if (ta) {
        formatCtxRef.current = { textarea: ta, clientX: e.clientX, clientY: e.clientY }
      } else {
        const hit = document.elementFromPoint(e.clientX, e.clientY)
        const block = hit?.closest('[data-md-source-start]') as HTMLElement | null
        if (!block || !e.currentTarget.contains(block)) return
        formatCtxRef.current = { block, clientX: e.clientX, clientY: e.clientY }
      }
      setFormatMenu({ x: e.clientX, y: e.clientY })
    },
    [canWrite, viewMode],
  )

  const handleFormatMenuAction = useCallback(
    (action: MarkdownFormatAction) => {
      const ctx = formatCtxRef.current
      if (!ctx) return
      if (ctx.textarea) {
        const ta = ctx.textarea
        const sessionId = ta.dataset.mdSessionId
        if (!sessionId) return
        const result = runMarkdownFormatAction(
          ta.value,
          ta.selectionStart,
          ta.selectionEnd,
          action,
        )
        if (!result) return
        applyFormatToSession(sessionId, result)
        requestAnimationFrame(() => {
          ta.focus()
          ta.setSelectionRange(result.selectionStart, result.selectionEnd)
        })
        return
      }
      if (ctx.block) {
        void applyFormatFromPreview(ctx.block, ctx.clientX, ctx.clientY, action)
      }
    },
    [applyFormatFromPreview, applyFormatToSession],
  )

  const previewMarkdownSource =
    viewMode === 'split' && blockEdits.length === 0 ? splitPreviewContent : markdownContentSource

  const previewPane = (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        ref={viewScrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <article
          ref={previewArticleRef}
          data-md-block-edit={previewAllowsInline ? '1' : undefined}
          className={`markdown-preview mx-auto max-w-3xl px-4 py-6 text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 ${
            previewAllowsInline ? 'cursor-text md-preview-editable' : canWrite ? 'md-preview-linked' : ''
          }`}
          title={
            previewAllowsInline
              ? 'Klicken zum Bearbeiten in der Vorschau'
              : viewMode === 'split'
                ? 'Doppelklick: Cursor im Quelltext (links)'
                : canWrite
                  ? 'Doppelklick: Bearbeiten an dieser Stelle'
                  : undefined
          }
          onClick={
            canWrite && (viewMode === 'view' || viewMode === 'split')
              ? handlePreviewClick
              : undefined
          }
          onMouseDown={previewAllowsInline ? activateInlinePreviewAt : undefined}
          onDoubleClick={canWrite ? handlePreviewDoubleClick : undefined}
          onContextMenu={previewAllowsInline ? handlePreviewContextMenu : undefined}
        >
          {previewMarkdownSource.trim() ? (
            <MarkdownContent
              content={previewMarkdownSource}
              docPath={filePath}
              fileSources={fileSources}
              highlightSourceLine={viewHighlightLine}
              {...blockEditProps}
            />
          ) : canWrite ? (
            <button
              type="button"
              className={`w-full text-left text-sm text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 ${
                viewHighlightLine === 1 ? 'md-preview-line-focus rounded-sm bg-blue-700/10' : ''
              }`}
              data-md-source-start="1"
              data-md-source-end="1"
              onClick={(e) => {
                e.stopPropagation()
                if (viewMode === 'rich') {
                  openEmptyDocument()
                } else {
                  openRichAtEmptyDocument()
                }
              }}
            >
              {viewMode === 'rich'
                ? 'Klicken zum Schreiben…'
                : 'Doppelklick oder Tab Bearbeiten — in der Vorschau schreiben…'}
            </button>
          ) : (
            <p className="text-sm text-zinc-400">Kein Inhalt.</p>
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
      <MarkdownFormatContextMenu
        menu={formatMenu}
        onClose={() => setFormatMenu(null)}
        onAction={handleFormatMenuAction}
        disabled={!canWrite}
        showFormatActions={viewMode === 'rich'}
        onExportPdf={content.trim() ? openPdfExportDialog : undefined}
        pdfExporting={pdfExporting}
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
                clearBlockEdits()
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
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'presentation'}
              onClick={() => {
                setViewHighlightLine(null)
                clearBlockEdits()
                onViewModeChange('presentation')
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === 'presentation'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
              title="Folien (Trenner: Zeile mit nur ---)"
            >
              <Presentation className="h-3.5 w-3.5" />
              Folien
            </button>
            {canWrite && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'rich'}
                  onClick={() => {
                    clearBlockEdits()
                    onViewModeChange('rich')
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    viewMode === 'rich'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                  title="In der Vorschau bearbeiten (WYSIWYG-lite)"
                >
                  <SquarePen className="h-3.5 w-3.5" />
                  Bearbeiten
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'split'}
                  onClick={() => {
                    clearBlockEdits()
                    onViewModeChange('split')
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    viewMode === 'split'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                  title="Quelltext und Vorschau nebeneinander (wie VS Code)"
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  Geteilt
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'edit'}
                  onClick={() => {
                    clearBlockEdits()
                    onViewModeChange('edit')
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                    viewMode === 'edit'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                  title="Gesamtes Markdown bearbeiten"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Quelltext
                </button>
              </>
            )}
          </div>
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
        {inlineEditHint && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-[11px] leading-snug text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
            {inlineEditHint}
          </p>
        )}
        {!error && previewAllowsInline && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-sky-200/80 bg-sky-50/90 px-4 py-1.5 text-center text-[11px] leading-snug text-sky-950 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-100">
            <span className="font-medium">Klick</span> in einen Absatz zum Bearbeiten.{' '}
            <span className="font-medium">Rechtsklick</span> = Formatieren. Tab{' '}
            <span className="font-medium">Quelltext</span> für die gesamte Datei.
          </p>
        )}
        {!error && canWrite && viewMode === 'view' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Vorschau ist schreibgeschützt. <span className="font-medium">Doppelklick</span> oder Tab{' '}
            <span className="font-medium">Bearbeiten</span> — direkt in der Vorschau schreiben.
          </p>
        )}
        {!error && !canWrite && !loading && viewMode === 'view' && (
          <p className="mx-auto max-w-3xl shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Bearbeiten nur mit <span className="font-medium">Schreibzugriff</span> (Ordner in
            Chrome/Edge öffnen, nicht Legacy-Import oder reiner JSON-Index).
          </p>
        )}
        {!error && canWrite && viewMode === 'split' && (
          <p className="mx-auto max-w-none shrink-0 border-b border-zinc-200 bg-zinc-50 px-4 py-1.5 text-center text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-300">
            Links Quelltext, rechts Vorschau — <span className="font-medium">Doppelklick</span> in der Vorschau springt
            im Quelltext zur gleichen Stelle.
          </p>
        )}
        {showSource && viewMode === 'split' && (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-zinc-200 dark:border-zinc-800 lg:max-w-[50%] lg:border-b-0 lg:border-r">
              <div className="mx-auto flex min-h-0 w-full max-w-none flex-1 flex-col px-2 py-2 lg:px-3">
                <MarkdownTextareaWithToolbar
                  value={content}
                  onChange={onChange}
                  disabled={!canWrite}
                  placeholder="Markdown…"
                  stickyToolbar
                  focusRange={editFocus}
                  onFocusRangeApplied={() => setEditFocus(null)}
                  onEscapeAt={handleEscapeAt}
                  onLineAtCaret={syncHighlightFromCaret}
                />
              </div>
            </div>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">{previewPane}</div>
          </div>
        )}
        {showSource && viewMode === 'edit' && (
          <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-3 py-2">
            <MarkdownTextareaWithToolbar
              value={content}
              onChange={onChange}
              disabled={!canWrite}
              placeholder="Markdown…"
              stickyToolbar
              focusRange={editFocus}
              onFocusRangeApplied={() => setEditFocus(null)}
              onEscapeAt={handleEscapeAt}
            />
          </div>
        )}
        {(viewMode === 'view' || viewMode === 'rich') && previewPane}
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