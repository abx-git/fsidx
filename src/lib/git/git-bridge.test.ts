import { describe, expect, it, vi, beforeEach } from 'vitest'
import { FSIDX_GIT_BRIDGE_PREFIX, probeGitCli, resetGitCapabilitiesCache } from './git-bridge'

describe('probeGitCli', () => {
  beforeEach(() => {
    resetGitCapabilitiesCache()
    vi.restoreAllMocks()
  })

  it('reports unavailable when bridge fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')))
    const caps = await probeGitCli(true)
    expect(caps.available).toBe(false)
    expect(caps.bridgeReachable).toBe(false)
  })

  it('parses capabilities when git is installed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          available: true,
          version: '2.43.0',
          versionLine: 'git version 2.43.0',
        }),
      }),
    )
    const caps = await probeGitCli(true)
    expect(caps.available).toBe(true)
    expect(caps.version).toBe('2.43.0')
    expect(caps.bridgeReachable).toBe(true)
  })

  it('uses fsidx git bridge path', () => {
    expect(FSIDX_GIT_BRIDGE_PREFIX).toBe('/__fsidx/git')
  })
})