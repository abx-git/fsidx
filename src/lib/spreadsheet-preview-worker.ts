import { parseSpreadsheetBuffer } from './open-document-preview'

export type SpreadsheetWorkerRequest = { buffer: ArrayBuffer }

export type SpreadsheetWorkerResponse =
  | { ok: true; result: ReturnType<typeof parseSpreadsheetBuffer> }
  | { ok: false; error: string }

self.onmessage = (event: MessageEvent<SpreadsheetWorkerRequest>) => {
  try {
    const result = parseSpreadsheetBuffer(event.data.buffer)
    const response: SpreadsheetWorkerResponse = { ok: true, result }
    self.postMessage(response)
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Tabelle konnte nicht gelesen werden.'
    const response: SpreadsheetWorkerResponse = { ok: false, error: message }
    self.postMessage(response)
  }
}