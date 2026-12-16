import { describe, expect, it } from 'vitest'
import { shouldReloadPreviewFile } from './preview-file-reload'

describe('shouldReloadPreviewFile', () => {
  it('lädt neu bei neuem Pfad', () => {
    expect(
      shouldReloadPreviewFile({
        path: 'a.e2.json',
        loadedPath: 'b.e2.json',
        fileSourcesConnected: true,
        hadFileSources: true,
      }),
    ).toBe(true)
  })

  it('lädt neu wenn Ordner gerade verbunden wurde', () => {
    expect(
      shouldReloadPreviewFile({
        path: 'a.e2.json',
        loadedPath: null,
        fileSourcesConnected: true,
        hadFileSources: false,
      }),
    ).toBe(true)
  })

  it('überspringt Reload bei gleichem Pfad und nur Store-Metadaten-Update', () => {
    expect(
      shouldReloadPreviewFile({
        path: 'board.e2.json',
        loadedPath: 'board.e2.json',
        fileSourcesConnected: true,
        hadFileSources: true,
      }),
    ).toBe(false)
  })
})