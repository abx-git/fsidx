import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import {
  clearMarkdownDrafts,
  useMarkdownDocument,
} from './useMarkdownDocument'
import type { FileSourceStore } from '../lib/file-sources'

const readTextFromStoreMock = vi.fn<
  (
    store: FileSourceStore,
    relativePath: string,
    options?: { signal?: AbortSignal },
  ) => Promise<string>
>()

vi.mock('../lib/file-sources', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/file-sources')>()
  return {
    ...actual,
    readTextFromStore: (
      store: FileSourceStore,
      relativePath: string,
      options?: { signal?: AbortSignal },
    ) => readTextFromStoreMock(store, relativePath, options),
  }
})

function filesStore(entries: Record<string, string>): FileSourceStore {
  const files = new Map<string, File>()
  for (const [relativePath, text] of Object.entries(entries)) {
    files.set(relativePath, new File([text], relativePath.split('/').pop() ?? relativePath))
  }
  return { kind: 'files', rootName: 'root', files }
}

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
} {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useMarkdownDocument', () => {
  const store = filesStore({ 'a.md': 'alpha', 'b.md': 'beta' })

  beforeEach(() => {
    clearMarkdownDrafts()
    readTextFromStoreMock.mockReset()
  })

  it('discards stale read when switching paths before the first load finishes', async () => {
    const loadA = deferred<string>()
    const loadB = deferred<string>()

    readTextFromStoreMock.mockImplementation((_fs, path) => {
      if (path === 'a.md') return loadA.promise
      if (path === 'b.md') return loadB.promise
      return Promise.reject(new Error(`unexpected path ${path}`))
    })

    const { result, rerender } = renderHook(
      ({ path }: { path: string | null }) =>
        useMarkdownDocument(path, store, { selectionRevision: 0 }),
      { initialProps: { path: 'a.md' as string | null } },
    )

    await waitFor(() => {
      expect(readTextFromStoreMock).toHaveBeenCalledWith(
        store,
        'a.md',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
    })

    await act(async () => {
      rerender({ path: 'b.md' })
    })

    expect(result.current.loadedPath).not.toBe('a.md')
    expect(result.current.content).not.toBe('alpha')

    await act(async () => {
      loadA.resolve('alpha')
      await Promise.resolve()
    })
    expect(result.current.content).not.toBe('alpha')

    await act(async () => {
      loadB.resolve('beta')
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(result.current.loadedPath).toBe('b.md')
      expect(result.current.content).toBe('beta')
      expect(result.current.loading).toBe(false)
    })
  })

  it('clears displayed path binding immediately on path change', async () => {
    const loadB = deferred<string>()
    readTextFromStoreMock.mockImplementation((_fs, path) => {
      if (path === 'a.md') return Promise.resolve('alpha')
      if (path === 'b.md') return loadB.promise
      return Promise.reject(new Error(`unexpected path ${path}`))
    })

    const { result, rerender } = renderHook(
      ({ path }: { path: string | null }) =>
        useMarkdownDocument(path, store, { selectionRevision: 0 }),
      { initialProps: { path: 'a.md' as string | null } },
    )

    await waitFor(() => {
      expect(result.current.loadedPath).toBe('a.md')
      expect(result.current.content).toBe('alpha')
    })

    await act(async () => {
      rerender({ path: 'b.md' })
    })

    expect(result.current.loadedPath).not.toBe('a.md')
    expect(result.current.content).toBe('')
    expect(result.current.loading).toBe(true)

    await act(async () => {
      loadB.resolve('beta')
      await Promise.resolve()
    })

    await waitFor(() => {
      expect(result.current.loadedPath).toBe('b.md')
      expect(result.current.content).toBe('beta')
    })
  })

  it('loads on first path focus without a redundant selectionRevision bump', async () => {
    readTextFromStoreMock.mockImplementation((_fs, path) =>
      Promise.resolve(path === 'note.md' ? '# Hello' : ''),
    )
    const store = filesStore({ 'note.md': '# Hello' })

    const { result, rerender } = renderHook(
      ({ path, revision }: { path: string | null; revision: number }) =>
        useMarkdownDocument(path, store, { selectionRevision: revision }),
      { initialProps: { path: null as string | null, revision: 0 } },
    )

    await act(async () => {
      rerender({ path: 'note.md', revision: 0 })
    })

    await waitFor(() => {
      expect(result.current.loadedPath).toBe('note.md')
      expect(result.current.content).toBe('# Hello')
      expect(result.current.loading).toBe(false)
    })
  })
})