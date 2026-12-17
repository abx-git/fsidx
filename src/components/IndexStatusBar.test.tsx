import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { IndexStatusBar } from './IndexStatusBar'

describe('IndexStatusBar', () => {
  it('zeigt Indizierung und Index-Modus', () => {
    render(
      <IndexStatusBar
        progress={{ phase: 'indexing', scanned: 120, message: 'Hintergrund-Index (.fsidx)…' }}
        indexMode="paged"
        sourceKind="handles"
        manifest={{
          version: 1,
          indexedAt: '',
          rootName: 'demo',
          stats: { files: 80, directories: 10, totalBytes: 0, maxDepth: 2 },
          tree: { id: 'r', kind: 'directory', name: 'demo', path: '', depth: 0, children: [] },
          entries: [],
        }}
        onDiskWarning={null}
        sessionReady
      />,
    )
    const text = screen.getByRole('status').textContent ?? ''
    expect(text).toMatch(/Indizierung/)
    expect(text).toMatch(/Lokal/)
    expect(text).toMatch(/80 Dateien/)
  })
})