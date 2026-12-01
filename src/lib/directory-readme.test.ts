import { describe, expect, it } from 'vitest'
import { directoryReadmePath, parentDirForReadmeFile } from './directory-readme'

describe('parentDirForReadmeFile', () => {
  it('erkennt README.md im Workspace-Root', () => {
    expect(parentDirForReadmeFile('README.md')).toBe('')
    expect(directoryReadmePath('')).toBe('README.md')
  })

  it('erkennt README.md in Unterordnern', () => {
    expect(parentDirForReadmeFile('a/b/README.md')).toBe('a/b')
    expect(parentDirForReadmeFile('a/README.md')).toBe('a')
    expect(parentDirForReadmeFile('a/notes.md')).toBeNull()
  })
})