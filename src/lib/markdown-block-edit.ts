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

export function replaceLineRange(
  source: string,
  startLine1: number,
  endLine1: number,
  replacement: string,
): string {
  const lines = source.split('\n')
  const before = lines.slice(0, Math.max(0, startLine1 - 1))
  const after = lines.slice(Math.max(0, endLine1))
  const middle = replacement.split('\n')
  return [...before, ...middle, ...after].join('\n')
}

export function blockEditKey(startLine: number, endLine: number): string {
  return `${startLine}:${endLine}`
}

/** ATX-Überschrift: 1–6 für `#` … `######`, sonst null. */
export function atxHeadingLevel(blockText: string): number | null {
  const m = /^(#{1,6})(?:\s|$)/.exec(blockText)
  return m ? m[1]!.length : null
}

/** Diagramm-/Drawio-Fences: in der Vorschau rendern, nicht als Inline-Block bearbeiten. */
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

export function blockSourceIsInlineEditable(
  source: string,
  startLine1: number,
  endLine1: number,
): boolean {
  return !isDiagramFenceBlockText(getBlockSourceSlice(source, startLine1, endLine1))
}

export function sourceOffsetsForLineRange(
  source: string,
  startLine1: number,
  endLine1: number,
): { start: number; end: number } {
  const lines = source.split('\n')
  let start = 0
  for (let i = 0; i < startLine1 - 1 && i < lines.length; i++) {
    start += lines[i]!.length + 1
  }
  const slice = getBlockSourceSlice(source, startLine1, endLine1)
  return { start, end: start + slice.length }
}

export type BlockEditSession = {
  id: string
  startLine: number
  endLine: number
  text: string
}

/** Block-Entwürfe von unten nach oben in den Quelltext einsetzen. */
export function applyBlockEditsToSource(source: string, sessions: readonly BlockEditSession[]): string {
  const sorted = [...sessions].sort((a, b) => b.startLine - a.startLine)
  let next = source
  for (const session of sorted) {
    next = replaceLineRange(next, session.startLine, session.endLine, session.text)
  }
  return next
}

export function lineCountForText(text: string): number {
  if (!text) return 1
  return text.split('\n').length
}

/** Teilt Blocktext an der Cursor-Position in zwei Absätze (mit Leerzeile dazwischen im Dokument). */
export function splitBlockTextAtCursor(blockText: string, cursor: number): [string, string] {
  const left = blockText.slice(0, cursor)
  const right = blockText.slice(cursor)
  if (blockText.includes('\n')) {
    const combined = `${left}\n\n${right}`
    const idx = combined.indexOf('\n\n')
    if (idx >= 0) {
      return [combined.slice(0, idx), combined.slice(idx + 2)]
    }
  }
  return [left.replace(/\s+$/u, ''), right.replace(/^\s+/u, '')]
}

/** Enter in einzeiligen ATX-Überschriften: neuen Absatz darunter, Überschrift nicht zerlegen. */
export function resolveEnterSplitCursor(blockText: string, cursor: number): number {
  const firstNewline = blockText.indexOf('\n')
  const firstLine = firstNewline === -1 ? blockText : blockText.slice(0, firstNewline)
  if (atxHeadingLevel(firstLine) != null && firstNewline === -1) {
    return blockText.length
  }
  return cursor
}

/** Quelltext für Block-Split ohne überzählige Leerzeilen (z. B. „## T\\n\\n“ → zwei Zeilen). */
export function buildBlockSplitReplacement(partA: string, partB: string): string {
  const aLines = partA.length > 0 ? partA.split('\n') : []
  const bLines = partB.length > 0 ? partB.split('\n') : []
  if (aLines.length === 0 && bLines.length === 0) return ''
  if (aLines.length === 0) return bLines.join('\n')
  const out = [...aLines]
  if (bLines.length > 0) {
    out.push('')
    out.push(...bLines)
  } else {
    out.push('')
  }
  return out.join('\n')
}

export function sessionsAfterBlockSplit(
  source: string,
  session: BlockEditSession,
  cursor: number,
): { nextSource: string; sessions: BlockEditSession[] } {
  const splitAt = resolveEnterSplitCursor(session.text, cursor)
  const [partA, partB] = splitBlockTextAtCursor(session.text, splitAt)
  const middle = buildBlockSplitReplacement(partA, partB)
  const nextSource = replaceLineRange(source, session.startLine, session.endLine, middle)

  const aLineCount = partA.length > 0 ? partA.split('\n').length : 0
  const bLineCount = partB.length > 0 ? partB.split('\n').length : 0

  const sessionA: BlockEditSession = {
    id: blockEditKey(
      session.startLine,
      session.startLine + Math.max(0, aLineCount - 1),
    ),
    startLine: session.startLine,
    endLine: session.startLine + Math.max(0, aLineCount - 1),
    text: partA,
  }

  let secondStart: number
  if (aLineCount > 0 && bLineCount > 0) {
    secondStart = session.startLine + aLineCount + 1
  } else if (aLineCount > 0) {
    secondStart = session.startLine + aLineCount
  } else {
    secondStart = session.startLine
  }

  const sessionB: BlockEditSession = {
    id: blockEditKey(
      secondStart,
      secondStart + Math.max(0, bLineCount - 1),
    ),
    startLine: secondStart,
    endLine: secondStart + Math.max(0, bLineCount - 1),
    text: partB,
  }

  return { nextSource, sessions: [sessionA, sessionB] }
}

/** Zwei aufeinanderfolgende Vorschau-Blöcke zu einem Absatz zusammenführen. */
export function mergeBlocksInSource(
  source: string,
  upperStart: number,
  _upperEnd: number,
  upperText: string,
  _lowerStart: number,
  lowerEnd: number,
  lowerText: string,
): { nextSource: string; session: BlockEditSession; caret: number } {
  const left = upperText.replace(/\s+$/u, '')
  const right = lowerText.replace(/^\s+/u, '')
  let combined: string
  if (!left) combined = right
  else if (!right) combined = left
  else if (/\s$/u.test(left) || /^\s/u.test(right)) combined = `${left}${right}`
  else combined = `${left} ${right}`
  const nextSource = replaceLineRange(source, upperStart, lowerEnd, combined)
  const lines = lineCountForText(combined)
  const gap = combined.length - left.length - right.length
  const caret = left.length + gap
  const session: BlockEditSession = {
    id: blockEditKey(upperStart, upperStart + lines - 1),
    startLine: upperStart,
    endLine: upperStart + lines - 1,
    text: combined,
  }
  return { nextSource, session, caret: Math.min(caret, combined.length) }
}