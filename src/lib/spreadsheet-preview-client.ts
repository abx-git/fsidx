import { PREVIEW_LOAD_TIMEOUT_MESSAGE } from './preview-load-timeout'
import {
  type SpreadsheetPreview,
  parseSpreadsheetBuffer,
} from './open-document-preview'
import type { SpreadsheetWorkerResponse } from './spreadsheet-preview-worker'

export type SpreadsheetParseJob = {
  promise: Promise<SpreadsheetPreview>
  cancel: () => void
}

export function parseSpreadsheetBufferWithTimeout(
  data: ArrayBuffer,
  timeoutMs: number,
): SpreadsheetParseJob {
  let settled = false
  let worker: Worker | null = null
  let timeoutId = 0

  const cancel = () => {
    if (settled) return
    settled = true
    window.clearTimeout(timeoutId)
    worker?.terminate()
    worker = null
  }

  const promise = new Promise<SpreadsheetPreview>((resolve, reject) => {
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      worker?.terminate()
      worker = null
      fn()
    }

    timeoutId = window.setTimeout(
      () => finish(() => reject(new Error(PREVIEW_LOAD_TIMEOUT_MESSAGE))),
      timeoutMs,
    )

    const runSyncFallback = () => {
      try {
        finish(() => resolve(parseSpreadsheetBuffer(data)))
      } catch (err) {
        finish(() =>
          reject(
            err instanceof Error ? err : new Error('Tabelle konnte nicht gelesen werden.'),
          ),
        )
      }
    }

    try {
      worker = new Worker(new URL('./spreadsheet-preview-worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      runSyncFallback()
      return
    }

    worker.onmessage = (event: MessageEvent<SpreadsheetWorkerResponse>) => {
      const payload = event.data
      if (payload.ok) {
        finish(() => resolve(payload.result))
      } else {
        finish(() => reject(new Error(payload.error)))
      }
    }

    worker.onerror = () => {
      finish(() => reject(new Error('Tabellen-Vorschau im Hintergrund fehlgeschlagen.')))
    }

    try {
      const copy = data.slice(0)
      worker.postMessage({ buffer: copy }, [copy])
    } catch {
      worker.terminate()
      worker = null
      runSyncFallback()
    }
  })

  return { promise, cancel }
}