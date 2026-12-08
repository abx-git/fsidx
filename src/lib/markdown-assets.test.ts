import { describe, expect, it } from 'vitest'
import {
  joinRelativePath,
  preprocessObsidianEmbeds,
  relativeImageRefFromDoc,
  resolveAssetPath,
} from './markdown-assets'

describe('preprocessObsidianEmbeds', () => {
  it('wandelt ![[img.png]] in Markdown-Bild', () => {
    const out = preprocessObsidianEmbeds('Siehe ![[bilder/foo.png|Screenshot]]')
    expect(out).toContain('![Screenshot](')
    expect(out).toContain('fsidx-wiki:')
  })
})

describe('resolveAssetPath', () => {
  it('löst relative Pfade vom Dokument aus', () => {
    expect(resolveAssetPath('docs/readme.md', 'assets/pic.png')).toBe('docs/assets/pic.png')
    expect(resolveAssetPath('readme.md', './x.png')).toBe('x.png')
  })

  it('nimmt nackte Dateinamen aus dem MD-Ordner', () => {
    expect(resolveAssetPath('proj/notes/lese.md', 'bild.png')).toBe('proj/notes/bild.png')
    expect(resolveAssetPath('lese.md', 'bild.png')).toBe('bild.png')
  })
})

describe('joinRelativePath', () => {
  it('normalisiert ..', () => {
    expect(joinRelativePath('a/b', '../c.png')).toBe('a/c.png')
  })
})

describe('relativeImageRefFromDoc', () => {
  it('nutzt nur Dateinamen im gleichen Ordner', () => {
    expect(relativeImageRefFromDoc('proj/notes/lese.md', 'proj/notes/bild.png')).toBe('bild.png')
  })

  it('berechnet ../ für Nachbarordner', () => {
    expect(relativeImageRefFromDoc('proj/notes/lese.md', 'proj/assets/bild.png')).toBe(
      '../assets/bild.png',
    )
  })
})