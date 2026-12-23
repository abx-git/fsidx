import { describe, expect, it } from 'vitest'
import {
  EMBED_DOWNLOAD_MESSAGE,
  applyE2EmbedDownloadMessage,
  buildE2EmbedUrl,
  buildE2HostEditorUrl,
  buildE2IframeSrc,
} from './e2-embed'

describe('e2-embed urls', () => {
  it('nutzt /embed/ für Vorschau und /host/ für volles E2', () => {
    expect(buildE2EmbedUrl(false)).toMatch(/\/embed\/\?/)
    expect(buildE2EmbedUrl(false)).toContain('editable=0')
    expect(buildE2HostEditorUrl()).toMatch(/\/host\/\?/)
    expect(buildE2HostEditorUrl()).not.toContain('embed=1')
  })

  it('buildE2IframeSrc wählt Oberfläche', () => {
    expect(buildE2IframeSrc('embed', false)).toBe(buildE2EmbedUrl(false))
    expect(buildE2IframeSrc('full', true)).toBe(buildE2HostEditorUrl())
  })

  it('applyE2EmbedDownloadMessage rejects invalid payloads', () => {
    expect(applyE2EmbedDownloadMessage({ type: 'other' })).toBe(false)
    expect(applyE2EmbedDownloadMessage({ type: EMBED_DOWNLOAD_MESSAGE })).toBe(false)
  })
})