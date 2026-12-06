import { describe, expect, it, vi } from 'vitest'
import {
  inlineCanvasSafeStyles,
  normalizePdfExportArticleBox,
  pdfBaseName,
  prepareMarkdownRootForPdf,
} from './markdown-pdf-export-dom'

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

  it('normalizePdfExportArticleBox clears preview padding and margins', () => {
    const article = document.createElement('article')
    article.style.padding = '24px 16px'
    article.style.margin = '0 auto'
    normalizePdfExportArticleBox(article, 700)
    expect(article.style.padding).toBe('0px')
    expect(article.style.margin).toBe('0px')
    expect(article.style.maxWidth).toBe('700px')
  })

  it('inlineCanvasSafeStyles removes class attributes', () => {
    const el = document.createElement('div')
    el.className = 'text-zinc-900 dark:text-zinc-100'
    document.body.append(el)
    const spy = vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      getPropertyValue: (prop: string) => {
        if (prop === 'color') return 'rgb(24, 24, 27)'
        if (prop === 'background-color') return 'rgb(255, 255, 255)'
        return ''
      },
    } as unknown as CSSStyleDeclaration)
    inlineCanvasSafeStyles(el)
    expect(el.getAttribute('class')).toBeNull()
    expect(el.style.color).toBe('rgb(24, 24, 27)')
    spy.mockRestore()
    el.remove()
  })
})