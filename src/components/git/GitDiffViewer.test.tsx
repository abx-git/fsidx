import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GitDiffViewer } from './GitDiffViewer'
import { gitBlobViaBridge, gitDiffViaBridge } from '../../lib/git/git-bridge'

vi.mock('../../lib/git/git-bridge', () => ({
  gitDiffViaBridge: vi.fn(),
  gitBlobViaBridge: vi.fn(),
}))

const mockDiff = vi.mocked(gitDiffViaBridge)
const mockBlob = vi.mocked(gitBlobViaBridge)

const SAMPLE_PATCH = `diff --git a/readme.md b/readme.md
--- a/readme.md
+++ b/readme.md
@@ -1,2 +1,2 @@
 same
-old line
+new line
`

function stubBridgeResponses() {
  mockDiff.mockResolvedValue({ ok: true, patch: SAMPLE_PATCH })
  mockBlob.mockImplementation(async (req) => {
    if (req.rev === 'HEAD') {
      return { ok: true, content: 'same\nold line' }
    }
    if (req.rev === 'WORKTREE') {
      return { ok: true, content: 'same\nnew line' }
    }
    return { ok: false, error: 'unexpected rev' }
  })
}

describe('GitDiffViewer', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    stubBridgeResponses()
  })

  it('loads bridge data and shows side-by-side diff rows', async () => {
    render(
      <GitDiffViewer
        fileName="readme.md"
        filePath="docs/readme.md"
        repoCwd="/tmp/repo"
        onClose={() => {}}
      />,
    )

    await waitFor(() => {
      expect(screen.queryByText('Wird geladen…')).toBeNull()
    })

    expect(screen.getByText('Git Diff: readme.md')).toBeTruthy()
    expect(mockDiff).toHaveBeenCalledWith(
      expect.objectContaining({
        cwd: '/tmp/repo',
        filePath: 'docs/readme.md',
        baseRev: 'HEAD',
        compareRev: 'WORKTREE',
      }),
    )

    const tables = document.querySelectorAll('table')
    expect(tables.length).toBe(2)
    expect(screen.getAllByText('HEAD').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('WORKTREE').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('old line')).toBeTruthy()
    expect(screen.getByText('new line')).toBeTruthy()
    expect(screen.getAllByText('same').length).toBe(2)
  })

  it('shows unified patch when Unified mode is selected', async () => {
    render(
      <GitDiffViewer
        fileName="readme.md"
        filePath="docs/readme.md"
        repoCwd="/tmp/repo"
        onClose={() => {}}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText('old line')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Unified' }))

    await waitFor(() => {
      expect(document.querySelectorAll('table').length).toBe(0)
    })

    const pre = document.querySelector('pre')
    expect(pre).not.toBeNull()
    expect(pre!.textContent).toContain('-old line')
    expect(pre!.textContent).toContain('+new line')
    expect(pre!.textContent).toContain('diff --git')
  })
})