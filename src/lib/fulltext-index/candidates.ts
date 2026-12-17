import { fileExtension } from '../file-viewers'
import { isMarkdownPath } from '../file-sources'
import { isLinkJsonPath } from '../link/link-paths'
import { isE2JsonPath } from '../e2/e2-board-paths'
import { isEt2JsonPath } from '../et2/et2-board-paths'
import { isRBaseIndexedPath } from '../r-base/r-base-paths'
import { pluginViewerMatchesPath } from '../../plugins/registry'

const HTML = new Set(['html', 'htm'])
const JSON_EXT = new Set(['json', 'jsonc', 'json5'])
const TEXT_LIKE = new Set([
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
  'puml',
  'plantuml',
  'iuml',
  'wsd',
  'mmd',
  'mermaid',
  'rst',
  'adoc',
  'asciidoc',
  'svg',
])

const OPENDOC_TEXT = new Set(['odt', 'odp', 'fodt', 'fodp'])

export function isFullTextIndexCandidate(path: string, ext?: string): boolean {
  if (isLinkJsonPath(path) || isE2JsonPath(path) || isEt2JsonPath(path)) return false
  if (isRBaseIndexedPath(path)) return false
  if (pluginViewerMatchesPath(path).length > 0) return false

  const e = fileExtension(path, ext)
  if (isMarkdownPath(path)) return true
  if (HTML.has(e)) return true
  if (e === 'csv') return true
  if (JSON_EXT.has(e)) return true
  if (TEXT_LIKE.has(e)) return true
  if (OPENDOC_TEXT.has(e)) return true
  return false
}