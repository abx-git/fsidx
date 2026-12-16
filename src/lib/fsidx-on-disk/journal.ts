import { applyAddChild, applyRemoveChild, applyReplaceDir } from './dir-shard'
import type { FsidxDirChild, FsidxJournalOp } from './types'

export function parseJournalLines(text: string): FsidxJournalOp[] {
  const ops: FsidxJournalOp[] = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      ops.push(JSON.parse(trimmed) as FsidxJournalOp)
    } catch {
      /* skip corrupt line */
    }
  }
  return ops
}

export function serializeJournalOp(op: FsidxJournalOp): string {
  return JSON.stringify(op)
}

export function applyJournalOps(
  shards: Map<string, FsidxDirChild[]>,
  ops: FsidxJournalOp[],
): Map<string, FsidxDirChild[]> {
  for (const op of ops) {
    if (op.op === 'add') applyAddChild(shards, op.parent, op.child)
    else if (op.op === 'remove') applyRemoveChild(shards, op.parent, op.name)
    else if (op.op === 'replaceDir') applyReplaceDir(shards, op.path, op.children)
  }
  return shards
}
