import { isMarkdownPath } from './file-sources'
import { isDrawioPath } from './drawio'
import { drawioFileName } from './drawio/drawio-paths'
import { e2FileName, isE2JsonPath } from './e2/e2-board-paths'
import { et2FileName, isEt2JsonPath } from './et2/et2-board-paths'
import { isTskJsonPath, normalizeTskJsonFileNameInput } from './et2/tsk-paths'
import { isLinkJsonPath, linkFileName } from './link/link-paths'
import { isSpickzettelJsonPath, spickzettelFileName } from './spickzettel/spickzettel-paths'
import { normalizeRenameFileNameInput } from './move-workspace'
import { sanitizeNewName } from './create-workspace'

/** Vorgaben in Anlege-Dialogen (nur Stamm, ohne Endung). */
export const CREATE_FILENAME_STEM = {
  markdown: 'notiz',
  drawio: 'Diagramm',
  e2: 'Board',
  spickzettel: 'Spickzettel',
} as const

function drawioSuffixFromFileName(fileName: string): string {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.drawio.xml')) return '.drawio.xml'
  if (lower.endsWith('.drawio')) return '.drawio'
  if (lower.endsWith('.dio')) return '.dio'
  return '.drawio'
}

/** Anzeige-/Eingabewert für Umbenennen (ohne typische Endung). */
export function fileStemForPrompt(fileName: string, filePath: string): string {
  const name = fileName.replace(/\\/g, '/').split('/').pop() ?? fileName
  const path = filePath.replace(/\\/g, '/')

  if (isTskJsonPath(path)) {
    return name
      .replace(/\.tsk\.json$/i, '')
      .replace(/\.json$/i, '')
      .replace(/\.tsk$/i, '')
  }
  if (isE2JsonPath(path)) return name.replace(/\.e2\.json$/i, '')
  if (isEt2JsonPath(path)) return name.replace(/\.et2\.json$/i, '')
  if (isLinkJsonPath(path)) return name.replace(/\.link\.json$/i, '')
  if (isSpickzettelJsonPath(path)) {
    if (/^spickzettel\.json$/i.test(name)) return 'Spickzettel'
    return name.replace(/\.spickzettel\.json$/i, '')
  }
  if (isMarkdownPath(path)) return name.replace(/\.(md|markdown)$/i, '')
  if (isDrawioPath(path)) {
    const lower = name.toLowerCase()
    if (lower.endsWith('.drawio.xml')) return name.slice(0, -'.drawio.xml'.length)
    if (lower.endsWith('.drawio')) return name.slice(0, -'.drawio'.length)
    if (lower.endsWith('.dio')) return name.slice(0, -'.dio'.length)
  }

  const dot = name.lastIndexOf('.')
  if (dot > 0) return name.slice(0, dot)
  return name
}

/** Voller Dateiname nach Umbenennen (Endung wird automatisch ergänzt). */
export function resolveRenamedFileName(
  filePath: string,
  previousFileName: string,
  stemInput: string,
): string {
  const path = filePath.replace(/\\/g, '/')
  const prevName = previousFileName.replace(/\\/g, '/').split('/').pop() ?? previousFileName

  if (isTskJsonPath(path)) return normalizeTskJsonFileNameInput(stemInput)

  const base = normalizeRenameFileNameInput(stemInput)

  if (isE2JsonPath(path)) {
    const stem = sanitizeNewName(base.replace(/\.e2\.json$/i, ''), 'Board')
    return stem.toLowerCase().endsWith('.e2.json') ? stem : e2FileName(stem)
  }

  if (isEt2JsonPath(path)) {
    const stem = sanitizeNewName(base.replace(/\.et2\.json$/i, ''), 'Board')
    return stem.toLowerCase().endsWith('.et2.json') ? stem : et2FileName(stem)
  }

  if (isLinkJsonPath(path)) {
    const stem = sanitizeNewName(base.replace(/\.link\.json$/i, ''), 'Link')
    return linkFileName(stem)
  }

  if (isSpickzettelJsonPath(path)) {
    const stem = sanitizeNewName(base.replace(/\.spickzettel\.json$/i, ''), 'Spickzettel')
    return stem.toLowerCase().endsWith('.spickzettel.json') ? stem : spickzettelFileName(stem)
  }

  if (isMarkdownPath(path)) {
    const stem = base.replace(/\.(md|markdown)$/i, '')
    if (!stem) throw new Error('Ungültiger Dateiname.')
    if (/\.(md|markdown)$/i.test(base)) return base
    return `${stem}.md`
  }

  if (isDrawioPath(path)) {
    const suffix = drawioSuffixFromFileName(prevName)
    const stem = sanitizeNewName(
      base.replace(/\.drawio\.xml$/i, '').replace(/\.drawio$/i, '').replace(/\.dio$/i, ''),
      'Diagramm',
    )
    if (stem.toLowerCase().endsWith(suffix.toLowerCase())) return stem
    const normalized =
      suffix === '.drawio' && !stem.toLowerCase().endsWith('.drawio')
        ? drawioFileName(stem)
        : `${stem}${suffix}`
    return normalized
  }

  const dot = prevName.lastIndexOf('.')
  if (dot <= 0) return base
  const suffix = prevName.slice(dot)
  const stemOnly = base.replace(new RegExp(`${suffix.replace('.', '\\.')}$`, 'i'), '')
  return `${stemOnly}${suffix}`
}