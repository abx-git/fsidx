export type FullTextIndexWriteEvent = {
  relativePath: string
  text?: string
  blob?: Blob
}

export type FullTextIndexHandler = (event: FullTextIndexWriteEvent) => void | Promise<void>

let handler: FullTextIndexHandler | null = null

export function setFullTextIndexHandler(next: FullTextIndexHandler | null): void {
  handler = next
}

export function notifyFullTextIndexAfterWrite(
  relativePath: string,
  payload: { text?: string; blob?: Blob },
): void {
  if (!handler) return
  void handler({ relativePath, ...payload })
}