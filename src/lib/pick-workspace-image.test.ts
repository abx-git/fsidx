import { describe, expect, it } from 'vitest'
import { listWorkspaceImagePaths } from './pick-workspace-image'

describe('listWorkspaceImagePaths', () => {
  const indexed = [
    'notes/a.md',
    'notes/pic.png',
    'notes/sub/x.jpg',
    'other/z.gif',
    'data.bin',
  ]

  it('filtert nach Ordner der Markdown-Datei', () => {
    const list = listWorkspaceImagePaths(indexed, 'notes/a.md', 'folder')
    expect(list.map((e) => e.markdownRef)).toEqual(['pic.png'])
  })

  it('liefert den gesamten Index', () => {
    const list = listWorkspaceImagePaths(indexed, 'notes/a.md', 'workspace')
    expect(list.map((e) => e.workspacePath)).toEqual([
      'notes/pic.png',
      'notes/sub/x.jpg',
      'other/z.gif',
    ])
  })
})