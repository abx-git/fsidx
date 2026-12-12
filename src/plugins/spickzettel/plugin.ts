import { StickyNote } from 'lucide-react'
import type { FsidxPlugin } from '../types'
import { SpickzettelViewer } from './SpickzettelViewer'
import { createSpickzettelInScope } from './create-spickzettel'
import {
  isSpickzettelJsonPath,
  spickzettelFileName,
  SPICKZETTEL_SEARCH_TAGS,
} from './spickzettel-paths'
import { sanitizeNewName } from '../../lib/create-workspace'

const DEFAULT_STEM = 'Spickzettel'

export const spickzettelPlugin: FsidxPlugin = {
  id: 'spickzettel',
  name: 'Spickzettel',
  viewer: {
    id: 'spickzettel-viewer',
    kind: 'spickzettel',
    label: 'Spickzettel (Prozeduren & Befehle)',
    defaultPriority: 50,
    matchesPath: isSpickzettelJsonPath,
    Viewer: SpickzettelViewer,
  },
  create: {
    id: 'spickzettel-new',
    label: 'Spickzettel anlegen',
    title: 'Neue Spickzettel-Datei (*.spickzettel.json)',
    icon: StickyNote,
    defaultStem: DEFAULT_STEM,
    requiresWrite: true,
    async run(ctx) {
      const nameInput = ctx.promptStem(DEFAULT_STEM)
      if (nameInput === null) return
      const { row } = await createSpickzettelInScope(
        ctx.fileSources,
        ctx.parentPath,
        nameInput.trim() || undefined,
        ctx.indexedPaths,
      )
      const newId = ctx.registerRow(row)
      ctx.navigateToParent(ctx.parentPath)
      ctx.openCreated(row, newId, 'spickzettel')
    },
  },
  filename: {
    id: 'spickzettel-filename',
    matchesPath: isSpickzettelJsonPath,
    stemForPrompt(fileName) {
      if (/^spickzettel\.json$/i.test(fileName)) return 'Spickzettel'
      return fileName.replace(/\.spickzettel\.json$/i, '')
    },
    resolveRenamed(_filePath, stemInput) {
      const stem = sanitizeNewName(stemInput.replace(/\.spickzettel\.json$/i, ''), 'Spickzettel')
      return stem.toLowerCase().endsWith('.spickzettel.json') ? stem : spickzettelFileName(stem)
    },
  },
}

export { SPICKZETTEL_SEARCH_TAGS }