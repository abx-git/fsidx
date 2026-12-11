import { isDrawioSource } from './drawio'
import { isMermaidSource, isPlantUmlSource } from './plantuml'

/** Zeilen 1-basiert, inkl. start und end. */
export function getBlockSourceSlice(source: string, startLine1: number, endLine1: number): string {
  const lines = source.split('\n')
  const start = Math.max(0, startLine1 - 1)
  const end = Math.min(lines.length - 1, endLine1 - 1)
  if (start > end || start >= lines.length) return ''
  return lines.slice(start, end + 1).join('\n')
}

/** Diagramm-/Drawio-Fences: in der Vorschau rendern, nicht als Rohtext-Block bearbeiten. */
export function isDiagramFenceBlockText(blockText: string): boolean {
  const trimmed = blockText.trim()
  const fence = /^```([\w-]*)\r?\n([\s\S]*?)```\s*$/m.exec(trimmed)
  if (fence) {
    const lang = (fence[1] ?? '').toLowerCase()
    const body = fence[2] ?? ''
    if (lang === 'mermaid' || (!lang && isMermaidSource(body))) return true
    if (lang === 'plantuml' || lang === 'puml' || (!lang && isPlantUmlSource(body))) return true
    if (lang === 'drawio' || (!lang && isDrawioSource(body))) return true
    return false
  }
  return (
    isMermaidSource(trimmed) || isPlantUmlSource(trimmed) || isDrawioSource(trimmed)
  )
}