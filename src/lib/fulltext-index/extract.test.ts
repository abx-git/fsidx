import { describe, expect, it } from 'vitest'
import { extractFullTextFromString, combineMetadataAndContentBlob } from './extract'
import { isFullTextIndexCandidate } from './candidates'

describe('isFullTextIndexCandidate', () => {
  it('includes markdown and excludes link json', () => {
    expect(isFullTextIndexCandidate('notes/readme.md')).toBe(true)
    expect(isFullTextIndexCandidate('x.link.json')).toBe(false)
  })
})

describe('extractFullTextFromString', () => {
  it('strips HTML tags', async () => {
    const text = await extractFullTextFromString('page/index.html', '<p>Hello <b>world</b></p>')
    expect(text).toBe('Hello world')
  })

  it('indexes markdown body', async () => {
    const text = await extractFullTextFromString('a/doc.md', '# Title\n\nSecret keyword here.')
    expect(text).toContain('Secret keyword here')
  })
})

describe('combineMetadataAndContentBlob', () => {
  it('merges metadata and content lowercased', () => {
    const blob = combineMetadataAndContentBlob('readme.md docs/readme.md', 'Body TEXT')
    expect(blob).toContain('body text')
    expect(blob).toContain('readme.md')
  })
})