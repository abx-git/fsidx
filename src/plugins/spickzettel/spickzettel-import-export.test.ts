import { describe, expect, it } from 'vitest'
import {
  loadBundledGitWorkflowExample,
  prepareImportedSpickzettelDocument,
} from './spickzettel-import-export'

describe('spickzettel-import-export', () => {
  it('loads bundled Git workflow example with four lists under root', () => {
    const doc = loadBundledGitWorkflowExample()
    expect(doc.schemaVersion).toBe(1)
    expect(doc.title).toBe('Git-Workflow')
    const gitFolder = doc.root.children.find((c) => c.type === 'folder' && c.name === 'Git-Workflow')
    expect(gitFolder?.type).toBe('folder')
    if (gitFolder?.type === 'folder') {
      expect(gitFolder.children.filter((c) => c.type === 'list')).toHaveLength(4)
    }
  })

  it('prepareImportedSpickzettelDocument refreshes updatedAt', () => {
    const doc = loadBundledGitWorkflowExample()
    const before = doc.updatedAt
    const next = prepareImportedSpickzettelDocument(doc)
    expect(next.updatedAt).not.toBe(before)
  })
})