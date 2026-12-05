import type { TextareaEditResult } from './markdown-textarea-edit'
import {
  insertAtCursor,
  insertImage,
  insertLink,
  prefixLinesInRange,
  setHeadingAtCursor,
  wrapSelection,
} from './markdown-textarea-edit'

export type MarkdownFormatAction =
  | 'bold'
  | 'italic'
  | 'code'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'link'
  | 'image'
  | 'ul'
  | 'ol'
  | 'quote'
  | 'fence'
  | 'hr'

export function runMarkdownFormatAction(
  value: string,
  start: number,
  end: number,
  action: MarkdownFormatAction,
): TextareaEditResult | null {
  switch (action) {
    case 'bold':
      return wrapSelection(value, start, end, '**', '**', 'Text')
    case 'italic':
      return wrapSelection(value, start, end, '*', '*', 'Text')
    case 'code':
      return wrapSelection(value, start, end, '`', '`', 'code')
    case 'h1':
      return setHeadingAtCursor(value, start, 1)
    case 'h2':
      return setHeadingAtCursor(value, start, 2)
    case 'h3':
      return setHeadingAtCursor(value, start, 3)
    case 'link': {
      const url = window.prompt('Link-URL', 'https://')
      if (url === null || !url.trim()) return null
      return insertLink(value, start, end, url.trim())
    }
    case 'image': {
      const path = window.prompt(
        'Bilddatei (relativ, standardmäßig im gleichen Ordner wie die Datei)',
        'bild.png',
      )
      if (path === null || !path.trim()) return null
      return insertImage(value, start, end, path.trim())
    }
    case 'ul':
      return prefixLinesInRange(value, start, end, '- ')
    case 'ol':
      return prefixLinesInRange(value, start, end, '', true)
    case 'quote':
      return prefixLinesInRange(value, start, end, '> ')
    case 'fence':
      return wrapSelection(value, start, end, '```\n', '\n```', 'code')
    case 'hr':
      return insertAtCursor(value, start, end, '\n\n---\n\n')
    default:
      return null
  }
}