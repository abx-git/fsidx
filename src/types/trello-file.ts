export const FSIDX_TRELLO_FORMAT = 'fsidx-trello-v1' as const

export interface FsidxTrelloUiPrefs {
  defaultListId?: string
  compactLists?: boolean
}

export interface FsidxTrelloFile {
  format: typeof FSIDX_TRELLO_FORMAT
  version: 1
  title: string
  boardId?: string
  boardUrl?: string
  shortLink?: string
  ui?: FsidxTrelloUiPrefs
}