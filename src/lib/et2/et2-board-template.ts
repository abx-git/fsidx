import { ET2_EXPORT_FORMAT } from '../../types/et2-legacy'

function newRootId(): string {
  return `root-${Math.random().toString(36).slice(2, 10)}`
}

/** Minimales ET2-Board (`hierarchical-task-manager`, scope board). */
export function newEt2BoardJson(title = 'Neues ET2-Board'): string {
  const doc = {
    format: ET2_EXPORT_FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    scope: 'board' as const,
    roots: [
      {
        id: newRootId(),
        kind: 'card' as const,
        title: title.trim() || 'Neues ET2-Board',
        children: [] as unknown[],
      },
    ],
    relations: [] as unknown[],
  }
  return JSON.stringify(doc, null, 2)
}