import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { FileSourceStore } from '../lib/file-sources'
import { ensureWritePermission } from '../lib/file-sources'
import {
  applyBlockEditsToSource,
  blockEditKey,
  blockSourceIsInlineEditable,
  getBlockSourceSlice,
  mergeBlocksInSource,
  sessionsAfterBlockSplit,
  sourceOffsetsForLineRange,
  type BlockEditSession,
} from '../lib/markdown-block-edit'
import { findPreviewBlockIndex, listPreviewBlocks } from '../lib/markdown-block-nav'
import {
  runMarkdownFormatAction,
  type MarkdownFormatAction,
} from '../lib/markdown-format-actions'
import type { TextareaEditResult } from '../lib/markdown-textarea-edit'
import {
  findInlineMarkdownTextarea,
  scheduleFocusInlineMarkdownTextarea,
} from '../lib/markdown-inline-focus'
import { sourceRangeFromPreviewClick } from '../lib/markdown-view-click'

type Params = {
  content: string
  onChange: (value: string) => void
  filePath: string
  canWrite: boolean
  viewMode: string
  previewArticleRef: RefObject<HTMLElement | null>
  fileSources: FileSourceStore | null
  onInlineEditBlocked?: (message: string | null) => void
}

export function useMarkdownPreviewBlockEdit({
  content,
  onChange,
  filePath,
  canWrite,
  viewMode,
  previewArticleRef,
  fileSources,
  onInlineEditBlocked,
}: Params) {
  const [blockEdits, setBlockEdits] = useState<BlockEditSession[]>([])
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null)
  const [focusBlockAtStart, setFocusBlockAtStart] = useState(false)
  const [focusBlockCaret, setFocusBlockCaret] = useState<number | null>(null)
  const [focusBlockNonce, setFocusBlockNonce] = useState(0)
  const writeReadyRef = useRef(false)

  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mirrorRenderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blockEditsRef = useRef(blockEdits)
  const contentRef = useRef(content)
  contentRef.current = content
  const undoStackRef = useRef<string[]>([])
  const redoStackRef = useRef<string[]>([])
  const undoBatchPendingRef = useRef(false)

  const workingSource = useCallback(() => {
    if (blockEditsRef.current.length === 0) return contentRef.current
    return applyBlockEditsToSource(contentRef.current, blockEditsRef.current)
  }, [])

  const pushUndoSnapshot = useCallback(() => {
    const snap = workingSource()
    if (undoStackRef.current.at(-1) === snap) return
    undoStackRef.current.push(snap)
    if (undoStackRef.current.length > 100) undoStackRef.current.shift()
    redoStackRef.current = []
  }, [workingSource])

  const flushMirrorRender = useCallback(() => {
    if (!mirrorRenderTimerRef.current) return
    clearTimeout(mirrorRenderTimerRef.current)
    mirrorRenderTimerRef.current = null
    setBlockEdits(() => [...blockEditsRef.current])
  }, [])

  const flushPendingPersist = useCallback(() => {
    if (!persistTimerRef.current) return
    clearTimeout(persistTimerRef.current)
    persistTimerRef.current = null
    onChange(applyBlockEditsToSource(contentRef.current, blockEditsRef.current))
    undoBatchPendingRef.current = false
  }, [onChange])

  useEffect(() => {
    return () => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      if (mirrorRenderTimerRef.current) clearTimeout(mirrorRenderTimerRef.current)
    }
  }, [])

  const flushBlockEditsToDocument = useCallback(
    (sessions: readonly BlockEditSession[]) => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current)
        persistTimerRef.current = null
      }
      const merged = applyBlockEditsToSource(contentRef.current, sessions)
      onChange(merged)
    },
    [onChange],
  )

  const scheduleBlockPersist = useCallback(
    (sessions: readonly BlockEditSession[]) => {
      if (persistTimerRef.current) clearTimeout(persistTimerRef.current)
      persistTimerRef.current = setTimeout(() => {
        persistTimerRef.current = null
        onChange(applyBlockEditsToSource(contentRef.current, sessions))
        undoBatchPendingRef.current = false
      }, 400)
    },
    [onChange],
  )

  const applyDocumentSnapshot = useCallback(
    (source: string) => {
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current)
        persistTimerRef.current = null
      }
      undoBatchPendingRef.current = false
      setBlockEdits([])
      blockEditsRef.current = []
      setFocusBlockId(null)
      onChange(source)
    },
    [onChange],
  )

  const bumpFocus = useCallback((caret: number | null) => {
    setFocusBlockCaret(caret)
    setFocusBlockNonce((n) => n + 1)
  }, [])

  const activatePreviewBlock = useCallback(
    (startLine: number, endLine: number, focusAtStart: boolean, caretInBlock: number | null = null) => {
      const base = workingSource()
      const text = getBlockSourceSlice(base, startLine, endLine)
      const id = blockEditKey(startLine, endLine)
      setBlockEdits(() => {
        const prev = blockEditsRef.current
        const exists = prev.find((s) => s.id === id)
        const next = exists
          ? prev.map((s) =>
              s.id === id
                ? { ...s, text: getBlockSourceSlice(base, s.startLine, s.endLine) }
                : s,
            )
          : [...prev, { id, startLine, endLine, text }]
        blockEditsRef.current = next
        return next
      })
      setFocusBlockId(id)
      setFocusBlockAtStart(focusAtStart)
      bumpFocus(caretInBlock)
    },
    [workingSource, bumpFocus],
  )

  const handleNavigateBlock = useCallback(
    (sessionId: string, direction: 'prev' | 'next') => {
      flushPendingPersist()
      const article = previewArticleRef.current
      const session = blockEditsRef.current.find((s) => s.id === sessionId)
      if (!article || !session) return
      const blocks = listPreviewBlocks(article)
      const idx = findPreviewBlockIndex(blocks, session.startLine, session.endLine)
      const nextIdx = direction === 'next' ? idx + 1 : idx - 1
      if (idx < 0 || nextIdx < 0 || nextIdx >= blocks.length) return
      const target = blocks[nextIdx]!
      target.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      activatePreviewBlock(target.startLine, target.endLine, direction === 'next', null)
    },
    [activatePreviewBlock, flushPendingPersist, previewArticleRef],
  )

  const handleBlockUndo = useCallback(() => {
    flushPendingPersist()
    if (undoStackRef.current.length < 2) return
    const current = workingSource()
    redoStackRef.current.push(current)
    undoStackRef.current.pop()
    const prev = undoStackRef.current.at(-1)
    if (prev == null) return
    applyDocumentSnapshot(prev)
  }, [applyDocumentSnapshot, flushPendingPersist, workingSource])

  const handleBlockRedo = useCallback(() => {
    const next = redoStackRef.current.pop()
    if (next == null) return
    pushUndoSnapshot()
    applyDocumentSnapshot(next)
  }, [applyDocumentSnapshot, pushUndoSnapshot])

  const resetForPath = useCallback(() => {
    flushPendingPersist()
    blockEditsRef.current = []
    setBlockEdits([])
    setFocusBlockId(null)
    setFocusBlockCaret(null)
    undoStackRef.current = []
    redoStackRef.current = []
    undoBatchPendingRef.current = false
  }, [flushPendingPersist])

  useEffect(() => {
    resetForPath()
  }, [filePath, resetForPath])

  useEffect(() => {
    if (
      viewMode === 'edit' ||
      viewMode === 'split' ||
      viewMode === 'presentation' ||
      viewMode === 'view'
    ) {
      flushPendingPersist()
      blockEditsRef.current = []
      setBlockEdits([])
      setFocusBlockId(null)
    }
  }, [viewMode, flushPendingPersist])

  useEffect(() => {
    writeReadyRef.current = false
    if (!canWrite || fileSources?.kind !== 'handles') return
    let cancelled = false
    void ensureWritePermission(fileSources).then((ok) => {
      if (!cancelled) writeReadyRef.current = ok
    })
    return () => {
      cancelled = true
    }
  }, [canWrite, fileSources, filePath])

  const selectionInBlockFromPointer = useCallback(
    (block: HTMLElement, clientX: number, clientY: number) => {
      const startLine = Number.parseInt(block.dataset.mdSourceStart ?? '', 10)
      const endLine = Number.parseInt(block.dataset.mdSourceEnd ?? String(startLine), 10)
      const article = previewArticleRef.current
      if (!article || !Number.isFinite(startLine)) {
        return { start: 0, end: 0, sessionId: '' }
      }
      const end = Number.isFinite(endLine) ? endLine : startLine
      const range = sourceRangeFromPreviewClick(contentRef.current, article, clientX, clientY)
      const blockOff = sourceOffsetsForLineRange(contentRef.current, startLine, end).start
      const start = Math.max(0, range.start - blockOff)
      const endOff = Math.max(start, range.end - blockOff)
      return { start, end: endOff, sessionId: blockEditKey(startLine, end) }
    },
    [previewArticleRef],
  )

  const scheduleSessionTextareaFocus = useCallback(
    (sessionId: string, caret: number | null) => {
      scheduleFocusInlineMarkdownTextarea(
        () => findInlineMarkdownTextarea(previewArticleRef.current, sessionId),
        caret,
        false,
      )
    },
    [previewArticleRef],
  )

  const openBlockFromElement = useCallback(
    async (block: HTMLElement, clientX?: number, clientY?: number) => {
      if (fileSources?.kind === 'handles') {
        if (!writeReadyRef.current) {
          const ok = await ensureWritePermission(fileSources)
          writeReadyRef.current = ok
          if (!ok) {
            onInlineEditBlocked?.(
              'Schreibzugriff für den Ordner fehlt — bitte Ordner erneut verbinden und Lese-/Schreibzugriff erlauben.',
            )
            return false
          }
        }
        onInlineEditBlocked?.(null)
      }

      const startLine = Number.parseInt(block.dataset.mdSourceStart ?? '', 10)
      const endLine = Number.parseInt(block.dataset.mdSourceEnd ?? String(startLine), 10)
      if (!Number.isFinite(startLine) || startLine < 1) return false
      const end = Number.isFinite(endLine) ? endLine : startLine
      const noInline = block.dataset.mdNoInlineEdit === '1'
      const base = workingSource()
      const inlineOk = blockSourceIsInlineEditable(base, startLine, end)
      if (noInline || !inlineOk) {
        return false
      }

      const id = blockEditKey(startLine, end)
      if (blockEditsRef.current.length === 0) {
        undoStackRef.current = [contentRef.current]
        redoStackRef.current = []
      }

      let caretInBlock: number | null = null
      const article = previewArticleRef.current
      if (clientX != null && clientY != null && article) {
        const range = sourceRangeFromPreviewClick(
          contentRef.current,
          article,
          clientX,
          clientY,
        )
        const blockOff = sourceOffsetsForLineRange(contentRef.current, startLine, end).start
        if (range.line >= startLine && range.line <= end) {
          caretInBlock = Math.max(0, range.start - blockOff)
        }
      }

      setBlockEdits(() => {
        const prev = blockEditsRef.current
        if (prev.some((s) => s.id === id)) {
          return prev
        }
        const text = getBlockSourceSlice(base, startLine, end)
        const next = [...prev, { id, startLine, endLine: end, text }]
        blockEditsRef.current = next
        return next
      })
      setFocusBlockId(id)
      setFocusBlockAtStart(false)
      bumpFocus(caretInBlock)
      scheduleSessionTextareaFocus(id, caretInBlock)
      return true
    },
    [
      workingSource,
      previewArticleRef,
      fileSources,
      onInlineEditBlocked,
      bumpFocus,
      scheduleSessionTextareaFocus,
    ],
  )

  const handleBlockChange = useCallback(
    (id: string, text: string) => {
      if (!undoBatchPendingRef.current) {
        pushUndoSnapshot()
        undoBatchPendingRef.current = true
      }
      blockEditsRef.current = blockEditsRef.current.map((s) => (s.id === id ? { ...s, text } : s))
      if (mirrorRenderTimerRef.current) clearTimeout(mirrorRenderTimerRef.current)
      mirrorRenderTimerRef.current = setTimeout(() => {
        mirrorRenderTimerRef.current = null
        setBlockEdits(() => [...blockEditsRef.current])
      }, 48)
      scheduleBlockPersist(blockEditsRef.current)
    },
    [pushUndoSnapshot, scheduleBlockPersist],
  )

  const handleBlockSplit = useCallback(
    (id: string, cursor: number) => {
      pushUndoSnapshot()
      undoBatchPendingRef.current = false
      setBlockEdits(() => {
        const prev = blockEditsRef.current
        const session = prev.find((s) => s.id === id)
        if (!session) return prev
        const base = applyBlockEditsToSource(contentRef.current, prev)
        const { nextSource, sessions: split } = sessionsAfterBlockSplit(base, session, cursor)
        const nextSessions = [...prev.filter((s) => s.id !== id), ...split]
        onChange(nextSource)
        if (persistTimerRef.current) {
          clearTimeout(persistTimerRef.current)
          persistTimerRef.current = null
        }
        const focusId = split[1]?.id ?? split[0]?.id ?? null
        setFocusBlockId(focusId)
        const focusNew = Boolean(split[1])
        setFocusBlockAtStart(focusNew)
        blockEditsRef.current = nextSessions
        return nextSessions
      })
      const newBlock = blockEditsRef.current[1]
      if (newBlock) {
        bumpFocus(0)
        requestAnimationFrame(() => scheduleSessionTextareaFocus(newBlock.id, 0))
      }
    },
    [bumpFocus, onChange, pushUndoSnapshot, scheduleSessionTextareaFocus],
  )

  const handleBlockDismiss = useCallback(
    (id: string) => {
      flushMirrorRender()
      setBlockEdits(() => {
        const prev = blockEditsRef.current
        const next = prev.filter((s) => s.id !== id)
        blockEditsRef.current = next
        if (next.length === 0) {
          flushBlockEditsToDocument(prev)
        } else {
          scheduleBlockPersist(next)
        }
        return next
      })
      setFocusBlockId((current) => (current === id ? null : current))
    },
    [flushBlockEditsToDocument, flushMirrorRender, scheduleBlockPersist],
  )

  const handleFocusBlockApplied = useCallback(() => {
    setFocusBlockId(null)
    setFocusBlockAtStart(false)
    setFocusBlockCaret(null)
  }, [])

  const mergeSessionWithNeighbor = useCallback(
    (sessionId: string, direction: 'prev' | 'next') => {
      flushPendingPersist()
      const session = blockEditsRef.current.find((s) => s.id === sessionId)
      const article = previewArticleRef.current
      if (!session || !article) return
      const blocks = listPreviewBlocks(article)
      const idx = findPreviewBlockIndex(blocks, session.startLine, session.endLine)
      const neighborIdx = direction === 'prev' ? idx - 1 : idx + 1
      if (idx < 0 || neighborIdx < 0 || neighborIdx >= blocks.length) return
      const upperBlock = direction === 'prev' ? blocks[neighborIdx]! : blocks[idx]!
      const lowerBlock = direction === 'prev' ? blocks[idx]! : blocks[neighborIdx]!
      const base = applyBlockEditsToSource(contentRef.current, blockEditsRef.current)
      const textForBlock = (start: number, end: number) => {
        const live = blockEditsRef.current.find((s) => s.startLine === start && s.endLine === end)
        return live?.text ?? getBlockSourceSlice(base, start, end)
      }
      const upperText = textForBlock(upperBlock.startLine, upperBlock.endLine)
      const lowerText = textForBlock(lowerBlock.startLine, lowerBlock.endLine)
      pushUndoSnapshot()
      undoBatchPendingRef.current = false
      const { nextSource, session: merged, caret } = mergeBlocksInSource(
        base,
        upperBlock.startLine,
        upperBlock.endLine,
        upperText,
        lowerBlock.startLine,
        lowerBlock.endLine,
        lowerText,
      )
      onChange(nextSource)
      if (persistTimerRef.current) {
        clearTimeout(persistTimerRef.current)
        persistTimerRef.current = null
      }
      setBlockEdits([merged])
      blockEditsRef.current = [merged]
      setFocusBlockId(merged.id)
      setFocusBlockAtStart(false)
      bumpFocus(caret)
      scheduleSessionTextareaFocus(merged.id, caret)
    },
    [
      bumpFocus,
      flushPendingPersist,
      onChange,
      previewArticleRef,
      pushUndoSnapshot,
      scheduleSessionTextareaFocus,
    ],
  )

  const handleMergeBlockWithPrev = useCallback(
    (sessionId: string) => mergeSessionWithNeighbor(sessionId, 'prev'),
    [mergeSessionWithNeighbor],
  )

  const handleMergeBlockWithNext = useCallback(
    (sessionId: string) => mergeSessionWithNeighbor(sessionId, 'next'),
    [mergeSessionWithNeighbor],
  )

  const clearBlockEdits = useCallback(() => {
    flushPendingPersist()
    blockEditsRef.current = []
    setBlockEdits([])
    setFocusBlockId(null)
  }, [flushPendingPersist])

  const openEmptyDocument = useCallback(() => {
    if (blockEditsRef.current.length === 0) {
      undoStackRef.current = [contentRef.current]
      redoStackRef.current = []
    }
    setBlockEdits([{ id: '1:1', startLine: 1, endLine: 1, text: '' }])
    blockEditsRef.current = [{ id: '1:1', startLine: 1, endLine: 1, text: '' }]
    setFocusBlockId('1:1')
    setFocusBlockAtStart(true)
    bumpFocus(0)
  }, [bumpFocus])

  const applyFormatToSession = useCallback(
    (sessionId: string, result: TextareaEditResult) => {
      if (!undoBatchPendingRef.current) {
        pushUndoSnapshot()
        undoBatchPendingRef.current = true
      }
      setBlockEdits(() => {
        const prev = blockEditsRef.current
        const next = prev.map((s) => (s.id === sessionId ? { ...s, text: result.value } : s))
        blockEditsRef.current = next
        scheduleBlockPersist(next)
        return next
      })
      bumpFocus(result.selectionStart)
    },
    [bumpFocus, pushUndoSnapshot, scheduleBlockPersist],
  )

  const applyFormatFromPreview = useCallback(
    async (
      block: HTMLElement,
      clientX: number,
      clientY: number,
      action: MarkdownFormatAction,
    ) => {
      const opened = await openBlockFromElement(block, clientX, clientY)
      if (!opened) return
      const { start, end, sessionId } = selectionInBlockFromPointer(block, clientX, clientY)
      const session = blockEditsRef.current.find((s) => s.id === sessionId)
      if (!session) return
      const result = runMarkdownFormatAction(session.text, start, end, action)
      if (!result) return
      applyFormatToSession(sessionId, result)
      requestAnimationFrame(() => {
        const ta = block.querySelector('textarea') as HTMLTextAreaElement | null
        if (!ta) return
        ta.focus()
        ta.setSelectionRange(result.selectionStart, result.selectionEnd)
      })
    },
    [applyFormatToSession, openBlockFromElement, selectionInBlockFromPointer],
  )

  const markdownContentSource =
    blockEdits.length > 0
      ? applyBlockEditsToSource(contentRef.current, blockEditsRef.current)
      : content

  const getExportMarkdownSource = useCallback(() => {
    flushPendingPersist()
    return workingSource()
  }, [flushPendingPersist, workingSource])

  const blockEditProps =
    canWrite && viewMode === 'rich'
      ? {
          blockEdits,
          onBlockChange: handleBlockChange,
          onBlockSplit: handleBlockSplit,
          onBlockDismiss: handleBlockDismiss,
          canWrite: true as const,
          focusBlockId,
          focusBlockAtStart,
          onFocusBlockApplied: handleFocusBlockApplied,
          onNavigateBlock: handleNavigateBlock,
          onBlockUndo: handleBlockUndo,
          onBlockRedo: handleBlockRedo,
          focusBlockCaret,
          focusBlockNonce,
          onMergeBlockWithPrev: handleMergeBlockWithPrev,
          onMergeBlockWithNext: handleMergeBlockWithNext,
        }
      : {}

  return {
    blockEditProps,
    markdownContentSource,
    blockEdits,
    openBlockFromElement,
    openEmptyDocument,
    clearBlockEdits,
    flushPendingPersist,
    getExportMarkdownSource,
    applyFormatToSession,
    applyFormatFromPreview,
  }
}