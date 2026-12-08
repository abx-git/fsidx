import { marked } from 'marked'
import TurndownService from 'turndown'
import { gfm } from 'turndown-plugin-gfm'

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

export function markdownToEditableHtml(markdown: string): string {
  const source = markdown.trimEnd()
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