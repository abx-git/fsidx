import { useCallback, useRef, type RefObject } from 'react'
import type { FileSourceStore } from '../lib/file-sources'

type Params = {
  content: string
  onChange: (value: string) => void
  filePath: string
  canWrite: boolean
  viewMode: string
  previewArticleRef: RefObject<HTMLElement | null>
  fileSources: FileSourceStore | null
}

/** Quelltext-Sync für die Vorschau; Bearbeitung nur in Geteilt/Quelltext (VS-Code-Modell). */
export function useMarkdownPreviewBlockEdit({ content }: Params) {
  const contentRef = useRef(content)
  contentRef.current = content

  const clearBlockEdits = useCallback(() => {}, [])

  const flushPendingPersist = useCallback(() => {}, [])

  const getExportMarkdownSource = useCallback(() => contentRef.current, [])

  const blockEditProps = {}

  return {
    blockEditProps,
    clearBlockEdits,
    flushPendingPersist,
    getExportMarkdownSource,
  }
}