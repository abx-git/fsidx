import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { PREVIEW_LOAD_TIMEOUT_MS } from '../lib/preview-load-timeout'

describe('preview load timeout guard', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('simulates arming and disarming before deadline', () => {
    let fired = false
    const id = window.setTimeout(() => {
      fired = true
    }, PREVIEW_LOAD_TIMEOUT_MS)
    window.clearTimeout(id)
    vi.advanceTimersByTime(PREVIEW_LOAD_TIMEOUT_MS + 1)
    expect(fired).toBe(false)
  })
})