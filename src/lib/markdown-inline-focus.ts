/** Fokus + Caret in einer Inline-Ghost-Textarea; gibt true zurück wenn das Element aktiv ist. */
export function focusInlineMarkdownTextarea(
  textarea: HTMLTextAreaElement,
  caret: number | null,
  focusAtStart: boolean,
): boolean {
  const len = textarea.value.length
  const pos =
    caret != null
      ? Math.min(Math.max(0, caret), len)
      : focusAtStart
        ? 0
        : len
  try {
    textarea.focus({ preventScroll: true })
  } catch {
    textarea.focus()
  }
  textarea.setSelectionRange(pos, pos)
  return document.activeElement === textarea
}

export function scheduleFocusInlineMarkdownTextarea(
  locate: () => HTMLTextAreaElement | null,
  caret: number | null,
  focusAtStart: boolean,
  onSettled?: () => void,
  maxFrames = 16,
): void {
  let frames = 0
  const tick = () => {
    const ta = locate()
    if (ta && focusInlineMarkdownTextarea(ta, caret, focusAtStart)) {
      onSettled?.()
      return
    }
    frames += 1
    if (frames >= maxFrames) {
      if (ta) focusInlineMarkdownTextarea(ta, caret, focusAtStart)
      onSettled?.()
      return
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

export function findInlineMarkdownTextarea(
  root: ParentNode | null | undefined,
  sessionId: string,
): HTMLTextAreaElement | null {
  if (!root) return null
  const escaped =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(sessionId)
      : sessionId.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  return root.querySelector(`textarea[data-md-session-id="${escaped}"]`)
}