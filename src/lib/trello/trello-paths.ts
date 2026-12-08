export const TRELLO_JSON_SUFFIX = '.trello.json'

export function isTrelloJsonPath(relativePath: string): boolean {
  return relativePath.replace(/\\/g, '/').toLowerCase().endsWith(TRELLO_JSON_SUFFIX)
}

export function trelloFileName(baseLabel: string, attempt = 0): string {
  const safe =
    baseLabel.trim().replace(/[/\\:*?"<>|]+/g, '-').replace(/\s+/g, ' ') || 'Trello'
  const stem = attempt === 0 ? safe : `${safe}-${attempt + 1}`
  return `${stem}${TRELLO_JSON_SUFFIX}`
}

export function defaultNewTrelloPath(dirPath: string, attempt = 0): string {
  const name = trelloFileName('Trello', attempt)
  return dirPath ? `${dirPath}/${name}` : name
}

export function pickNewTrelloPath(dirPath: string, indexedPaths: string[]): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = defaultNewTrelloPath(dirPath, attempt)
    if (!indexedPaths.includes(candidate)) return candidate
  }
  return defaultNewTrelloPath(dirPath, Date.now() % 1000)
}

export function makeTrelloCardRef(trelloJsonPath: string, cardId: string): string {
  return `${trelloJsonPath}#card:${cardId}`
}

export function parseTrelloCardRef(ref: string): { trelloPath: string; cardId: string } | null {
  const idx = ref.indexOf('#card:')
  if (idx < 0) return null
  const trelloPath = ref.slice(0, idx)
  const cardId = ref.slice(idx + '#card:'.length)
  if (!trelloPath || !cardId) return null
  return { trelloPath, cardId }
}