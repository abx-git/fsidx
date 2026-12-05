import { describe, expect, it } from 'vitest'
import { pdfBaseName, prepareMarkdownRootForPdf } from './markdown-pdf-export-dom'

describe('markdown-pdf-export-dom', () => {
  it('prepareMarkdownRootForPdf removes textarea and keeps render layer', () => {
    const root = document.createElement('article')
    root.innerHTML = `
      <div class="md-inline-edit-stack" data-md-block-edit="1">
        <div class="md-inline-render-layer"><p><strong>Hi</strong></p></div>
        <textarea data-md-session-id="1-1">**Hi**</textarea>
      </div>
    `
    prepareMarkdownRootForPdf(root)
    expect(root.querySelector('textarea')).toBeNull()
    expect(root.textContent).toContain('Hi')
    expect(root.querySelector('[data-md-block-edit]')).toBeNull()
  })

  it('pdfBaseName strips .md and unsafe chars', () => {
    expect(pdfBaseName('Notes.md')).toBe('Notes')
    expect(pdfBaseName('')).toBe('document')
  })
})