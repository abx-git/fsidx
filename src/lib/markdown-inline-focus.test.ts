import { describe, expect, it, vi } from 'vitest'
import {
  findInlineMarkdownTextarea,
  focusInlineMarkdownTextarea,
  scheduleFocusInlineMarkdownTextarea,
} from './markdown-inline-focus'

describe('markdown-inline-focus', () => {
  it('findInlineMarkdownTextarea matches data-md-session-id', () => {
    const root = document.createElement('article')
    const ta = document.createElement('textarea')
    ta.dataset.mdSessionId = 'L1-L1'
    root.append(ta)
    expect(findInlineMarkdownTextarea(root, 'L1-L1')).toBe(ta)
    expect(findInlineMarkdownTextarea(root, 'missing')).toBeNull()
  })

  it('focusInlineMarkdownTextarea clamps caret and selects range', () => {
    const ta = document.createElement('textarea')
    ta.value = 'hello'
    document.body.append(ta)
    ta.focus = vi.fn(function (this: HTMLTextAreaElement) {
      HTMLElement.prototype.focus.call(this)
    })
    const ok = focusInlineMarkdownTextarea(ta, 99, false)
    expect(ta.selectionStart).toBe(5)
    expect(ta.selectionEnd).toBe(5)
    expect(typeof ok).toBe('boolean')
    ta.remove()
  })

  it('scheduleFocusInlineMarkdownTextarea retries until textarea exists', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame'] })
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      return raf(() => {
        cb(0)
      })
    }

    const ta = document.createElement('textarea')
    ta.value = 'x'
    document.body.append(ta)
    let calls = 0
    const done = vi.fn()
    scheduleFocusInlineMarkdownTextarea(() => {
      calls += 1
      return calls >= 2 ? ta : null
    }, 1, false, done, 8)

    await vi.waitFor(() => expect(done).toHaveBeenCalled())
    expect(ta.selectionStart).toBe(1)
    ta.remove()
    vi.useRealTimers()
  })
})