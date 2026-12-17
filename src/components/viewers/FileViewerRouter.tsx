import type { FileViewerKind } from '../../lib/file-viewers'
import type { FileSourceStore } from '../../lib/file-sources'
import { useFileBlob, useFileText } from '../../hooks/useFileResource'
import { MarkdownEditor } from '../MarkdownEditor'
import { HtmlEditor } from './HtmlEditor'
import type { HtmlViewMode } from '../../hooks/useHtmlDocument'
import type { MarkdownViewMode } from '../../hooks/useMarkdownDocument'
import { ImageViewer } from './ImageViewer'
import { TextViewer } from './TextViewer'
import { CsvViewer } from './CsvViewer'
import type { CsvViewMode } from '../../hooks/useCsvDocument'
import type { CsvFormat } from '../../lib/csv/csv-format'
import { MediaViewer } from './MediaViewer'
import { PdfViewer } from './PdfViewer'
import { BinaryViewer } from './BinaryViewer'
import { DiagramViewer } from './DiagramViewer'
import { SpreadsheetViewer } from './SpreadsheetViewer'
import { OpenDocumentViewer } from './OpenDocumentViewer'
import { LinkDirectTabRedirect, LinkViewer } from './LinkViewer'
import { E2BoardViewer, type E2BoardViewerSlice } from './E2BoardViewer'
import { Et2BoardViewer, type Et2BoardViewerSlice } from './Et2BoardViewer'
import { RBaseViewer, type RBaseViewerSlice } from './RBaseViewer'
import { renderPluginViewer } from '../../plugins/registry'
import { parseLinkFile, resolveLinkOpenIn } from '../../lib/link/link-file'
import { useMemo } from 'react'

export interface FileViewTarget {
  viewer: FileViewerKind
  path: string
  name: string
  lastModified?: number
}

interface HtmlSlice {
  content: string
  updateContent: (v: string) => void
  viewMode: HtmlViewMode
  setViewMode: (m: HtmlViewMode) => void
  loading: boolean
  error: string | null
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  selectionRevision?: number
}

interface CsvSlice {
  content: string
  rows: string[][]
  updateContent: (v: string) => void
  updateCell: (ri: number, ci: number, v: string) => void
  appendRow: () => void
  appendColumn: () => void
  deleteRows: (indices: number[]) => void
  deleteColumns: (indices: number[]) => void
  format: CsvFormat
  updateFormat: (patch: Partial<CsvFormat>) => void
  viewMode: CsvViewMode
  setViewMode: (m: CsvViewMode) => void
  loading: boolean
  error: string | null
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  dirty?: boolean
  save: () => Promise<unknown>
}

interface MarkdownSlice {
  content: string
  contentPath?: string | null
  updateContent: (v: string) => void
  viewMode: MarkdownViewMode
  setViewMode: (m: MarkdownViewMode) => void
  loading: boolean
  error: string | null
  canWrite?: boolean
  saving?: boolean
  saveError?: string | null
  selectionRevision?: number
}

interface FileViewerRouterProps {
  target: FileViewTarget
  fileSources: FileSourceStore | null
  onClose: () => void
  markdown?: MarkdownSlice | null
  html?: HtmlSlice | null
  e2Board?: E2BoardViewerSlice | null
  et2Board?: Et2BoardViewerSlice | null
  rBase?: RBaseViewerSlice | null
  csv?: CsvSlice | null
  indexedPaths?: string[]
  size?: number
  /** Full center pane vs compact right sidebar (hides Zurück). */
  variant?: 'center' | 'sidebar'
}

export function FileViewerRouter({
  target,
  fileSources,
  onClose,
  markdown,
  html,
  e2Board,
  et2Board,
  rBase,
  csv,
  indexedPaths = [],
  size,
  variant = 'center',
}: FileViewerRouterProps) {
  const showBackButton = variant === 'center'
  const fillHeight = variant === 'sidebar'
  const needsBlob = ['image', 'pdf', 'audio', 'video', 'binary'].includes(target.viewer)
  const blobState = useFileBlob(needsBlob ? target.path : null, fileSources)
  const textState = useFileText(
    target.viewer === 'text' ||
      target.viewer === 'json' ||
      target.viewer === 'diagram' ||
      target.viewer === 'link'
      ? target.path
      : null,
    fileSources,
  )

  const linkDoc = useMemo(() => {
    if (target.viewer !== 'link' || !textState.text) return null
    try {
      return parseLinkFile(textState.text)
    } catch {
      return null
    }
  }, [target.viewer, textState.text])

  const linkParseError =
    target.viewer === 'link' && textState.text && !linkDoc
      ? 'Link-Datei ungültig (fsidx-link-v1).'
      : null

  const pluginView = renderPluginViewer(target.viewer, {
    fileName: target.name,
    filePath: target.path,
    fileSources,
    onClose,
    showBackButton,
    fillHeight,
  })
  if (pluginView) return pluginView

  if (target.viewer === 'e2-board') {
    return (
      <E2BoardViewer
        fileName={target.name}
        filePath={target.path}
        onClose={onClose}
        showBackButton={showBackButton}
        fillHeight={fillHeight}
        e2={
          e2Board ?? {
            json: '',
            loading: true,
            error: null,
            canWrite: false,
          }
        }
      />
    )
  }

  if (target.viewer === 'et2-board') {
    return (
      <Et2BoardViewer
        fileName={target.name}
        filePath={target.path}
        onClose={onClose}
        showBackButton={showBackButton}
        fillHeight={fillHeight}
        et2={
          et2Board ?? {
            json: '',
            loading: true,
            error: null,
            canWrite: false,
          }
        }
      />
    )
  }

  if (target.viewer === 'r-base' && rBase) {
    return (
      <RBaseViewer
        fileName={target.name}
        filePath={target.path}
        onClose={onClose}
        showBackButton={showBackButton}
        fillHeight={fillHeight}
        indexedPaths={indexedPaths}
        rBase={rBase}
      />
    )
  }

  if (target.viewer === 'html' && html) {
    return (
      <HtmlEditor
        fileName={target.name}
        filePath={target.path}
        content={html.content}
        onChange={html.updateContent}
        viewMode={html.viewMode}
        onViewModeChange={html.setViewMode}
        loading={html.loading}
        error={html.error}
        onClose={onClose}
        showBackButton={showBackButton}
        fillHeight={fillHeight}
        canWrite={html.canWrite}
        saving={html.saving}
        saveError={html.saveError}
        selectionRevision={html.selectionRevision}
      />
    )
  }

  if (target.viewer === 'csv' && csv) {
    return (
      <CsvViewer
        fileName={target.name}
        filePath={target.path}
        content={csv.content}
        rows={csv.rows}
        onContentChange={csv.updateContent}
        onCellChange={csv.updateCell}
        onAppendRow={csv.appendRow}
        onAppendColumn={csv.appendColumn}
        onDeleteRows={csv.deleteRows}
        onDeleteColumns={csv.deleteColumns}
        format={csv.format}
        onFormatChange={csv.updateFormat}
        viewMode={csv.viewMode}
        onViewModeChange={csv.setViewMode}
        loading={csv.loading}
        error={csv.error}
        onClose={onClose}
        showBackButton={showBackButton}
        canWrite={csv.canWrite}
        saving={csv.saving}
        saveError={csv.saveError}
        dirty={csv.dirty}
        onSave={() => csv.save().then(() => {})}
      />
    )
  }

  if (target.viewer === 'markdown' && markdown) {
    return (
      <MarkdownEditor
        fileName={target.name}
        filePath={target.path}
        content={markdown.content}
        contentPath={markdown.contentPath}
        onChange={markdown.updateContent}
        viewMode={markdown.viewMode}
        onViewModeChange={markdown.setViewMode}
        loading={markdown.loading}
        error={markdown.error}
        onClose={onClose}
        showBackButton={showBackButton}
        fillHeight={fillHeight}
        canWrite={markdown.canWrite}
        saving={markdown.saving}
        saveError={markdown.saveError}
        fileSources={fileSources}
        indexedPaths={indexedPaths}
        selectionRevision={markdown.selectionRevision}
      />
    )
  }

  switch (target.viewer) {
    case 'diagram':
      return (
        <DiagramViewer
          fileName={target.name}
          filePath={target.path}
          text={textState.text}
          loading={textState.loading}
          error={textState.error}
          onClose={onClose}
          showBackButton={showBackButton}
          fillHeight={fillHeight}
        />
      )
    case 'image':
      return (
        <ImageViewer
          fileName={target.name}
          filePath={target.path}
          objectUrl={blobState.objectUrl}
          loading={blobState.loading}
          error={blobState.error}
          onClose={onClose}
          showBackButton={showBackButton}
          fillHeight={fillHeight}
        />
      )
    case 'pdf':
      return (
        <PdfViewer
          fileName={target.name}
          filePath={target.path}
          objectUrl={blobState.objectUrl}
          loading={blobState.loading}
          error={blobState.error}
          onClose={onClose}
          showBackButton={showBackButton}
          fillHeight={fillHeight}
        />
      )
    case 'audio':
      return (
        <MediaViewer
          fileName={target.name}
          filePath={target.path}
          objectUrl={blobState.objectUrl}
          kind="audio"
          loading={blobState.loading}
          error={blobState.error}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
    case 'video':
      return (
        <MediaViewer
          fileName={target.name}
          filePath={target.path}
          objectUrl={blobState.objectUrl}
          kind="video"
          loading={blobState.loading}
          error={blobState.error}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
    case 'link': {
      if (
        linkDoc &&
        resolveLinkOpenIn(linkDoc) === 'tab' &&
        !textState.loading &&
        !textState.error &&
        !linkParseError
      ) {
        return <LinkDirectTabRedirect doc={linkDoc} onClose={onClose} />
      }
      return (
        <LinkViewer
          fileName={target.name}
          filePath={target.path}
          title={linkDoc?.title ?? target.name}
          url={linkDoc?.url ?? ''}
          loading={textState.loading}
          error={textState.error ?? linkParseError}
          onClose={onClose}
          showBackButton={showBackButton}
          fillHeight={fillHeight}
        />
      )
    }
    case 'json':
      return (
        <TextViewer
          fileName={target.name}
          filePath={target.path}
          text={textState.text}
          loading={textState.loading}
          error={textState.error}
          onClose={onClose}
          formattedJson
          showBackButton={showBackButton}
        />
      )
    case 'text':
      return (
        <TextViewer
          fileName={target.name}
          filePath={target.path}
          text={textState.text}
          loading={textState.loading}
          error={textState.error}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
    case 'spreadsheet':
      return (
        <SpreadsheetViewer
          fileName={target.name}
          filePath={target.path}
          fileSources={fileSources}
          fileStamp={target.lastModified}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
    case 'opendocument':
      return (
        <OpenDocumentViewer
          fileName={target.name}
          filePath={target.path}
          fileSources={fileSources}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
    default:
      return (
        <BinaryViewer
          fileName={target.name}
          filePath={target.path}
          blob={blobState.blob}
          size={size}
          loading={blobState.loading}
          error={blobState.error}
          onClose={onClose}
          showBackButton={showBackButton}
        />
      )
  }
}