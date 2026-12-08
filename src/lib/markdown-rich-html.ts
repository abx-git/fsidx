import { marked } from 'marked'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'
import { preprocessObsidianEmbeds } from './markdown-assets'
import { FSIDX_EDITABLE_IMG_SRC } from './markdown-rich-images'

marked.setOptions({
  gfm: true,
  breaks: false,
})

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*',
})

turndown.use(gfm)

turndown.addRule('strikethrough', {
  filter: ['del', 's'],
  replacement: (content) => `~~${content}~~`,
})

turndown.addRule('fsidxEditableImage', {
  filter: 'img',
  replacement: (_content, node) => {
    const el = node as HTMLImageElement
    const src = el.getAttribute(FSIDX_EDITABLE_IMG_SRC) || el.getAttribute('src') || ''
    if (!src || src.startsWith('blob:')) {
      const stored = el.getAttribute(FSIDX_EDITABLE_IMG_SRC)
      if (stored) {
        const alt = el.alt ?? ''
        return `![${alt}](${stored})`
      }
      return ''
    }
    const alt = el.alt ?? ''
    return `![${alt}](${src})`
  },
})

export function markdownToEditableHtml(markdown: string): string {
  const source = preprocessObsidianEmbeds(markdown.trimEnd())
  if (!source) {
    return '<p><br></p>'
  }
  const html = marked.parse(source, { async: false })
  return typeof html === 'string' ? html : ''
}

export function editableHtmlToMarkdown(html: string): string {
  const norm = html.trim()
  if (!norm || norm === '<p><br></p>' || norm === '<br>') {
    return ''
  }
  const md = turndown.turndown(html).replace(/\n{3,}/g, '\n\n').trimEnd()
  return md
}