import { describe, expect, it } from 'vitest'
import { sessionMatchesWorkspace } from './session-match'
import type { PersistedWorkspaceSession } from '../workspace-persist'
import type { FsidxMeta } from './types'

function session(
  partial: Partial<PersistedWorkspaceSession> & Pick<PersistedWorkspaceSession, 'manifest'>,
): PersistedWorkspaceSession {
  return {
    sourceKind: 'handles',
    currentPath: 'old/nested',
    selectedId: 'x',
    savedAt: '2020-01-01',
    slim: {
      rootName: 'Projekt',
      generation: 1,
      indexedAt: '2020-01-01T00:00:00.000Z',
      onDisk: true,
      stats: { files: 1, directories: 1, totalBytes: 0, maxDepth: 0 },
    },
    ...partial,
  }
}

const meta = (generation: number): FsidxMeta => ({
  format: 1,
  generator: 'fsidx',
  rootName: 'Projekt',
  generation,
  indexedAt: '2020-01-01T00:00:00.000Z',
  lastFullWalkAt: '2020-01-01T00:00:00.000Z',
  stats: { files: 1, directories: 1, totalBytes: 0, maxDepth: 0 },
  indexIncomplete: false,
})

describe('sessionMatchesWorkspace', () => {
  it('rejects different root names', () => {
    const s = session({ manifest: { version: 1, indexedAt: '', rootName: 'A', stats: meta(1).stats, tree: { id: 'root', kind: 'directory', name: 'A', path: '', depth: 0, children: [] }, entries: [] } })
    expect(sessionMatchesWorkspace(s, 'B', null)).toBe(false)
  })

  it('rejects same name but different on-disk generation', () => {
    const s = session({
      manifest: {
        version: 1,
        indexedAt: '',
        rootName: 'Projekt',
        stats: meta(1).stats,
        tree: { id: 'root', kind: 'directory', name: 'Projekt', path: '', depth: 0, children: [] },
        entries: [],
      },
    })
    expect(sessionMatchesWorkspace(s, 'Projekt', meta(2))).toBe(false)
  })

  it('accepts matching fingerprint', () => {
    const s = session({
      manifest: {
        version: 1,
        indexedAt: '',
        rootName: 'Projekt',
        stats: meta(1).stats,
        tree: { id: 'root', kind: 'directory', name: 'Projekt', path: '', depth: 0, children: [] },
        entries: [],
      },
    })
    expect(sessionMatchesWorkspace(s, 'Projekt', meta(1))).toBe(true)
  })
})