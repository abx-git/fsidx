export interface TrelloLabel {
  id: string
  name: string
  color: string | null
}

export interface TrelloList {
  id: string
  name: string
  closed: boolean
  pos: number
}

export interface TrelloCard {
  id: string
  name: string
  desc: string
  due: string | null
  idList: string
  url: string
  closed: boolean
  pos: number
  labels: TrelloLabel[]
  dateLastActivity?: string
}

export interface TrelloBoard {
  id: string
  name: string
  url: string
  shortLink?: string
  closed?: boolean
}

export type TrelloCardUpdatePatch = Partial<
  Pick<TrelloCard, 'name' | 'desc' | 'due' | 'idList' | 'closed' | 'pos'>
>