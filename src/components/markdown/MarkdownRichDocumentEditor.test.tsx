import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MarkdownRichDocumentEditor } from './MarkdownRichDocumentEditor'

describe('MarkdownRichDocumentEditor', () => {
  it('loads markdown into contenteditable and emits changes', async () => {
    const onChange = vi.fn()
    render(
      <MarkdownRichDocumentEditor
        content={'# Hello\n\n**world**'}
        onChange={onChange}
        filePath="notes/test.md"
        fileSources={null}
      />,
    )

    const box = screen.getByRole('textbox', { name: 'Markdown bearbeiten' })
    await waitFor(() => {
      expect(box.innerHTML.toLowerCase()).toContain('<h1')
    })
    expect(box.innerHTML).toContain('world')

    fireEvent.focus(box)
    fireEvent.input(box, { target: { innerHTML: '<h1>Hello</h1><p>changed</p>' } })
    fireEvent.blur(box)

    expect(onChange).toHaveBeenCalled()
    const md = onChange.mock.calls.at(-1)?.[0] as string
    expect(md).toContain('Hello')
    expect(md).toContain('changed')
  })
})