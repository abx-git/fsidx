import { queryTokenShards, type ShardSearchOptions } from './search-shards'
import type { FsidxTokenShard } from './types'

export type FsidxSearchClient = {
  setShards: (shards: FsidxTokenShard[]) => Promise<void>
  query: (options: ShardSearchOptions) => Promise<string[]>
  dispose: () => void
}

export function createFsidxSearchClient(): FsidxSearchClient {
  let shards: FsidxTokenShard[] = []
  let worker: Worker | null = null
  let seq = 0
  const pending = new Map<number, (value: unknown) => void>()

  try {
    worker = new Worker(new URL('./search-worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (evt: MessageEvent) => {
      const data = evt.data as { id?: number }
      if (typeof data?.id !== 'number') return
      const resolve = pending.get(data.id)
      if (resolve) {
        pending.delete(data.id)
        resolve(evt.data)
      }
    }
  } catch {
    worker = null
  }

  const call = (payload: object) =>
    new Promise<unknown>((resolve, reject) => {
      if (!worker) {
        reject(new Error('no worker'))
        return
      }
      const id = ++seq
      pending.set(id, resolve)
      worker.postMessage({ id, ...payload })
    })

  return {
    async setShards(next) {
      shards = next
      if (!worker) return
      try {
        await call({ type: 'setShards', shards: next })
      } catch {
        /* keep local copy */
      }
    },
    async query(options) {
      if (worker) {
        try {
          const res = (await call({ type: 'query', options })) as { paths?: string[] }
          if (Array.isArray(res.paths)) return res.paths
        } catch {
          /* fall through */
        }
      }
      return queryTokenShards(shards, options)
    },
    dispose() {
      worker?.terminate()
      worker = null
      pending.clear()
    },
  }
}
