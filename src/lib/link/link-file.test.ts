import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import {
  normalizeLinkUrl,
  parseLinkFile,
  resolveLinkOpenIn,
  serializeLinkFile,
  emptyLinkFile,
  openLinkInBrowserTab,
  tryOpenLinkTabFromPath,
} from './link-file'
import type { FileSourceStore } from '../file-sources'

describe('normalizeLinkUrl', () => {
  it('adds https and rejects non-http', () => {
    expect(normalizeLinkUrl('example.com')).toBe('https://example.com/')
    expect(() => normalizeLinkUrl('javascript:alert(1)')).toThrow()
  })
})

describe('parseLinkFile', () => {
  it('round-trips', () => {
    const doc = emptyLinkFile('Docs', 'https://cursor.com/docs')
    const text = serializeLinkFile(doc)
    const again = parseLinkFile(text)
    expect(again.url).toBe('https://cursor.com/docs')
    expect(again.title).toBe('Docs')
    expect(resolveLinkOpenIn(again)).toBe('iframe')
  })

  it('supports openIn tab', () => {
    const text = JSON.stringify({
      format: 'fsidx-link-v1',
      version: 1,
      title: 'Ext',
      url: 'https://example.com',
      openIn: 'tab',
    })
    const doc = parseLinkFile(text)
    expect(resolveLinkOpenIn(doc)).toBe('tab')
    expect(serializeLinkFile(doc)).toContain('"openIn": "tab"')
  })
})

describe('openLinkInBrowserTab', () => {
  const tabDoc = parseLinkFile(
    JSON.stringify({
      format: 'fsidx-link-v1',
      version: 1,
      title: 'Ext',
      url: 'https://example.com/page',
      openIn: 'tab',
    }),
  )
  const iframeDoc = emptyLinkFile('Docs', 'https://cursor.com/docs')

  beforeEach(() => {
    vi.stubGlobal('window', { open: vi.fn() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('opens a new tab only when openIn is tab', () => {
    expect(openLinkInBrowserTab(tabDoc)).toBe(true)
    expect(window.open).toHaveBeenCalledWith(
      'https://example.com/page',
      '_blank',
      'noopener,noreferrer',
    )

    vi.mocked(window.open).mockClear()
    expect(openLinkInBrowserTab(iframeDoc)).toBe(false)
    expect(window.open).not.toHaveBeenCalled()
  })
})

describe('tryOpenLinkTabFromPath', () => {
  const tabText = JSON.stringify({
    format: 'fsidx-link-v1',
    version: 1,
    title: 'Ext',
    url: 'https://example.com/tab',
    openIn: 'tab',
  })

  beforeEach(() => {
    vi.stubGlobal('window', { open: vi.fn() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reads .link.json and opens tab without iframe viewer path', async () => {
    const store: FileSourceStore = {
      kind: 'files',
      rootName: 'test',
      files: new Map([
        ['links/site.link.json', new File([tabText], 'site.link.json', { type: 'application/json' })],
      ]),
    }

    const opened = await tryOpenLinkTabFromPath(store, 'links/site.link.json')
    expect(opened).toBe(true)
    expect(window.open).toHaveBeenCalledWith(
      'https://example.com/tab',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('returns false for non-link paths and iframe mode', async () => {
    const store: FileSourceStore = {
      kind: 'files',
      rootName: 'test',
      files: new Map(),
    }

    expect(await tryOpenLinkTabFromPath(store, 'readme.md')).toBe(false)

    const iframeText = serializeLinkFile(emptyLinkFile('X', 'https://a.example/'))
    store.files.set('x.link.json', new File([iframeText], 'x.link.json', { type: 'application/json' }))
    expect(await tryOpenLinkTabFromPath(store, 'x.link.json')).toBe(false)
    expect(window.open).not.toHaveBeenCalled()
  })
})