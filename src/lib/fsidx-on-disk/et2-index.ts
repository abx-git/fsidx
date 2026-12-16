import { buildEt2TaskCountIndex } from '../et2/scan-folder-tasks'
import { isTaskFilePath, isTasksBundlePath } from '../et2/paths'
import { isTskJsonPath } from '../et2/tsk-paths'
import type { FsidxEt2Index } from './types'

export function isEt2IndexPath(relativePath: string): boolean {
  const norm = relativePath.replace(/\\/g, '/')
  return isTaskFilePath(norm) || isTasksBundlePath(norm) || isTskJsonPath(norm)
}

export function buildFsidxEt2Index(taskPaths: string[]): FsidxEt2Index {
  const unique = [...new Set(taskPaths.map((p) => p.replace(/\\/g, '/')))]
  const countsMap = buildEt2TaskCountIndex(unique)
  const counts: Record<string, number> = {}
  for (const [dir, n] of countsMap) counts[dir] = n
  return { counts, taskPaths: unique }
}

export function et2CountsToMap(counts: Record<string, number>): Map<string, number> {
  return new Map(Object.entries(counts))
}
