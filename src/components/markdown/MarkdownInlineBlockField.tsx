import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FileSourceStore } from '../../lib/file-sources'
import { atxHeadingLevel } from '../../lib/markdown-block-edit'
import {
  focusInlineMarkdownTextarea,
  scheduleFocusInlineMarkdownTextarea,
} from '../../lib/markdown-inline-focus'
import { MarkdownInlineBlockPreview } from './MarkdownInlineBlockPreview'
import { MarkdownInlinePlainMirror } from './MarkdownInlinePlainMirror'

interface MarkdownInlineBlockFieldProps {
  sessionId: string
  value: string
  onChange: (value: string) => void
  onEnterSplit: (cursor: number) => void
  onDismiss: () => void
  disabled?: boolean
  className?: string
  variant?: 'prose' | 'code'
  /** Unsichtbares Markdown in der Textarea; sichtbar ist die ReactMarkdown-Schicht darunter. */
  overlay?: boolean
  autoFocus?: boolean
  focusAtStart?: boolean
  focusCaret?: number | null
  focusNonce?: number
  onAutoFocusApplied?: () => void
  onNavigatePrev?: () => void
  onNavigateNext?: () => void
  onMergeWithPrev?: () => void
  onMergeWithNext?: () => void
  onUndo?: () => void
  onRedo?: () => void
  docPath?: string
  fileSources?: FileSourceStore | null
  compact?: boolean
}

function MarkdownInlineBlockFieldInner({
  sessionId,
  value,
  onChange,
  onEnterSplit,
  onDismiss,
  disabled = false,
  className,
  variant = 'prose',
  overlay = false,
  autoFocus = false,
  focusAtStart = false,
  focusCaret = null,
  focusNonce = 0,
  onAutoFocusApplied,
  onNavigatePrev,
  onNavigateNext,
  onMergeWithPrev,
  onMergeWithNext,
  onUndo,
  onRedo,
  docPath,
  fileSources = null,
  compact = false,
}: MarkdownInlineBlockFieldProps) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const lastFocusNonceRef = useRef(0)
  const [localValue, setLocalValue] = useState(value)

  useEffect(() => {
    setLocalValue(value)
  }, [sessionId, value, focusNonce])

  const syncHeight = () => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    let height = el.scrollHeight
    if (overlay) {
      const layer = el.closest('.md-inline-edit-stack')?.querySelector('.md-inline-render-layer')
      if (layer instanceof HTMLElement) {
        height = Math.max(height, layer.offsetHeight)
      }
    }
    el.style.height = `${height}px`
  }

  useLayoutEffect(() => {
    syncHeight()
  }, [localValue, overlay])

  useLayoutEffect(() => {
    if (!overlay) return
    const ta = ref.current
    const layer = ta?.closest('.md-inline-edit-stack')?.querySelector('.md-inline-render-layer')
    if (!(layer instanceof HTMLElement)) return
    const ro = new ResizeObserver(() => syncHeight())
    ro.observe(layer)
    return () => ro.disconnect()
  }, [overlay, sessionId])

  useLayoutEffect(() => {
    const nonceBump = focusNonce !== lastFocusNonceRef.current
    if (!autoFocus && !nonceBump) return
    lastFocusNonceRef.current = focusNonce

    const locate = () => ref.current
    const caret = focusCaret
    const atStart = focusAtStart

    if (locate() && focusInlineMarkdownTextarea(locate()!, caret, atStart)) {
      if (autoFocus) onAutoFocusApplied?.()
      return
    }

    scheduleFocusInlineMarkdownTextarea(
      () => ref.current,
      caret,
      atStart,
      autoFocus ? onAutoFocusApplied : undefined,
    )
  }, [autoFocus, focusAtStart, focusCaret, focusNonce, onAutoFocusApplied])

  useEffect(() => {
    if (!autoFocus) return
    syncHeight()
  }, [autoFocus])

  const ghost = variant === 'prose'
  const ghostOverlay = ghost && overlay
  const headingLevel = ghost ? atxHeadingLevel(localValue) : null
  const headingClass =
    headingLevel != null ? `md-inline-ghost-h${headingLevel}` : undefined

  const textarea = (
    <textarea
      ref={ref}
      value={localValue}
      disabled={disabled}
      rows={1}
      onChange={(e) => {
        const next = e.target.value
        setLocalValue(next)
        syncHeight()
        onChange(next)
      }}
      onKeyDown={(e) => {
        const mod = e.ctrlKey || e.metaKey
        if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          if (onUndo) {
            e.preventDefault()
            onUndo()
          }
          return
        }
        if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
          if (onRedo) {
            e.preventDefault()
            onRedo()
          }
          return
        }
        const pos = ref.current?.selectionStart ?? 0
        const end = ref.current?.selectionEnd ?? pos
        const atStart = pos === 0 && end === 0
        const atEnd = pos === localValue.length && end === localValue.length
        if (e.key === 'ArrowUp' && atStart) {
          if (onNavigatePrev) {
            e.preventDefault()
            onNavigatePrev()
          }
          return
        }
        if (e.key === 'ArrowDown' && atEnd) {
          if (onNavigateNext) {
            e.preventDefault()
            onNavigateNext()
          }
          return
        }
        if (e.key === 'ArrowLeft' && atStart && onNavigatePrev) {
          e.preventDefault()
          onNavigatePrev()
          return
        }
        if (e.key === 'ArrowRight' && atEnd && onNavigateNext) {
          e.preventDefault()
          onNavigateNext()
          return
        }
        if (e.key === 'Backspace' && atStart && onMergeWithPrev) {
          e.preventDefault()
          onMergeWithPrev()
          return
        }
        if (e.key === 'Delete' && atEnd && onMergeWithNext) {
          e.preventDefault()
          onMergeWithNext()
          return
        }
        if (e.key === 'Escape') {
          e.preventDefault()
          onDismiss()
          return
        }
        if (e.key === 'Enter' && e.shiftKey) {
          return
        }
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault()
          const cursor = ref.current?.selectionStart ?? localValue.length
          onEnterSplit(cursor)
          return
        }
      }}
      spellCheck
      className={[
        ghost ? 'md-inline-ghost-field' : 'md-inline-code-field',
        ghostOverlay ? 'md-inline-ghost-overlay' : undefined,
        headingClass,
        !ghost && overlay ? 'md-inline-code-overlay' : undefined,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label="Block bearbeiten"
      data-md-session-id={sessionId}
    />
  )

  if (!overlay) {
    return textarea
  }

  return (
    <div className="md-inline-edit-stack">
      <div className="md-inline-render-layer" aria-hidden>
        {ghost ? (
          <MarkdownInlineBlockPreview
            text={localValue}
            docPath={docPath}
            fileSources={fileSources}
            compact={compact}
          />
        ) : (
          <MarkdownInlinePlainMirror text={localValue} compact={compact} />
        )}
      </div>
      {textarea}
    </div>
  )
}

export const MarkdownInlineBlockField = memo(
  MarkdownInlineBlockFieldInner,
  (prev, next) =>
    prev.sessionId === next.sessionId
    && prev.disabled === next.disabled
    && prev.autoFocus === next.autoFocus
    && prev.focusAtStart === next.focusAtStart
    && prev.focusCaret === next.focusCaret
    && prev.focusNonce === next.focusNonce
    && prev.variant === next.variant
    && prev.overlay === next.overlay
    && prev.className === next.className,
  // navigation/undo callbacks intentionally ignored (stable via editor)
)