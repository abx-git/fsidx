/// <reference lib="webworker" />
import { queryTokenShards, type ShardSearchOptions } from './search-shards'
import type { FsidxTokenShard } from './types'

let shards: FsidxTokenShard[] = []

self.onmessage = (evt: MessageEvent) => {
  const data = evt.data as
    | { id: number; type: 'setShards'; shards: FsidxTokenShard[] }
    | { id: number; type: 'query'; options: ShardSearchOptions }
  if (!data || typeof data !== 'object') return
  if (data.type === 'setShards') {
    shards = data.shards
    self.postMessage({ id: data.id, type: 'ok' })
    return
  }
  if (data.type === 'query') {
    const paths = queryTokenShards(shards, data.options)
    self.postMessage({ id: data.id, type: 'result', paths })
  }
}
