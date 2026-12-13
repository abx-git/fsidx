import { extensionFromName } from './mime-hint'
import { isMarkdownPath } from './file-sources'
import { isOpenDocumentTextExtension, isSpreadsheetExtension } from './open-document-preview'
import { isLinkJsonPath } from './link/link-paths'
import { isDrawioPath } from './drawio'
import { isE2JsonPath } from './e2/e2-board-paths'
import { isEt2JsonPath } from './et2/et2-board-paths'
import { isRBaseIndexedPath } from './r-base/r-base-paths'
import {
  getViewerPluginByKind,
  pluginDefaultViewerKind,
  pluginViewerMatchesPath,
  pluginViewerMenuOptions,
} from '../plugins/registry'

export type FileViewerKind =
  | 'markdown'
  | 'html'
  | 'image'
  | 'diagram'
  | 'e2-board'
  | 'et2-board'
  | 'r-base'
  | 'spickzettel'
  | 'text'
  | 'json'
  | 'link'
  | 'pdf'
  | 'audio'
  | 'video'
  | 'spreadsheet'
  | 'csv'
  | 'opendocument'
  | 'binary'

export interface ViewerMenuOption {
  kind: FileViewerKind
  label: string
}

const HTML = new Set(['html', 'htm'])
const IMAGE = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif'])
const DIAGRAM = new Set(['puml', 'plantuml', 'iuml', 'wsd', 'mmd', 'mermaid'])
const TEXT = new Set([
  'txt',
  'log',
  'csv',
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'toml',
  'ini',
  'env',
  'sh',
  'bash',
  'py',
  'rb',
  'go',
  'rs',
  'java',
  'kt',
  'c',
  'h',
  'cpp',
  'hpp',
  'sql',
  'vue',
  'svelte',
])
const JSON_EXT = new Set(['json', 'jsonc', 'json5'])
const PDF = new Set(['pdf'])
const AUDIO = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'weba'])
const VIDEO = new Set(['mp4', 'webm', 'ogv', 'mov', 'mkv'])

export const VIEWER_MENU_LABELS: Record<FileViewerKind, string> = {
  markdown: 'Markdown (Lesen / Bearbeiten)',
  html: 'HTML (Vorschau / Quelltext)',
  image: 'Bildvorschau',
  diagram: 'Diagramm (Mermaid / PlantUML / draw.io)',
  'e2-board': 'E2 Domänenmodell (Event Storming / DDD)',
  'et2-board': 'ET2 Aufgaben-Board (hierarchical-task-manager)',
  'r-base': 'R-Base (Datensatz / Workspace)',
  spickzettel: 'Spickzettel (Prozeduren & Befehle)',
  text: 'Text / Quellcode',
  json: 'JSON (formatiert)',
  link: 'Web-Link (eingebettet)',
  pdf: 'PDF',
  audio: 'Audio abspielen',
  video: 'Video abspielen',
  spreadsheet: 'Tabelle (ODS / Excel)',
  csv: 'CSV (Tabelle / Text)',
  opendocument: 'OpenDocument (Text / Folien)',
  binary: 'Datei-Info & Download',
}

export function fileExtension(path: string, ext?: string): string {
  return (ext ?? extensionFromName(path) ?? '').toLowerCase()
}

export function viewerOptionsForFile(path: string, ext?: string): ViewerMenuOption[] {
  const e = fileExtension(path, ext)
  const kinds = new Set<FileViewerKind>()

  if (isMarkdownPath(path)) kinds.add('markdown')
  if (HTML.has(e)) {
    kinds.add('html')
    kinds.add('text')
  }
  if (IMAGE.has(e)) kinds.add('image')
  if (isE2JsonPath(path)) kinds.add('e2-board')
  if (isEt2JsonPath(path)) kinds.add('et2-board')
  if (isRBaseIndexedPath(path)) kinds.add('r-base')
  for (const opt of pluginViewerMenuOptions(path)) kinds.add(opt.kind)
  if (DIAGRAM.has(e) || isDrawioPath(path)) kinds.add('diagram')
  if (PDF.has(e)) kinds.add('pdf')
  if (AUDIO.has(e)) kinds.add('audio')
  if (VIDEO.has(e)) kinds.add('video')
  if (isSpreadsheetExtension(e)) kinds.add('spreadsheet')
  if (e === 'csv') kinds.add('csv')
  if (isOpenDocumentTextExtension(e)) kinds.add('opendocument')
  if (isLinkJsonPath(path)) kinds.add('link')
  if (
    JSON_EXT.has(e) &&
    !isLinkJsonPath(path) &&
    !isE2JsonPath(path) &&
    !isEt2JsonPath(path) &&
    pluginViewerMatchesPath(path).length === 0
  ) {
    kinds.add('json')
    kinds.add('text')
  }
  if (TEXT.has(e)) kinds.add('text')
  if (kinds.size === 0) kinds.add('binary')
  kinds.add('binary')

  const order: FileViewerKind[] = [
    'markdown',
    'html',
    'e2-board',
    'et2-board',
    'r-base',
    'spickzettel',
    'diagram',
    'image',
    'pdf',
    'video',
    'audio',
    'link',
    'json',
    'csv',
    'text',
    'spreadsheet',
    'opendocument',
    'binary',
  ]

  return order
    .filter((k) => kinds.has(k))
    .map((kind) => ({
      kind,
      label: getViewerPluginByKind(kind)?.label ?? VIEWER_MENU_LABELS[kind],
    }))
}

export function defaultViewerForFile(path: string, ext?: string): FileViewerKind {
  const e = fileExtension(path, ext)
  if (isMarkdownPath(path)) return 'markdown'
  if (HTML.has(e)) return 'html'
  if (isE2JsonPath(path)) return 'e2-board'
  if (isEt2JsonPath(path)) return 'et2-board'
  if (isRBaseIndexedPath(path)) return 'r-base'
  const pluginKind = pluginDefaultViewerKind(path)
  if (pluginKind) return pluginKind
  if (isDrawioPath(path)) return 'diagram'
  if (DIAGRAM.has(e)) return 'diagram'
  if (IMAGE.has(e)) return 'image'
  if (PDF.has(e)) return 'pdf'
  if (VIDEO.has(e)) return 'video'
  if (AUDIO.has(e)) return 'audio'
  if (isLinkJsonPath(path)) return 'link'
  if (JSON_EXT.has(e)) return 'json'
  if (e === 'csv') return 'csv'
  if (TEXT.has(e)) return 'text'
  if (isSpreadsheetExtension(e)) return 'spreadsheet'
  if (isOpenDocumentTextExtension(e)) return 'opendocument'
  return 'binary'
}