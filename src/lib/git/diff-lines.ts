export type DiffRowKind = 'same' | 'remove' | 'add'

export interface DiffRow {
  kind: DiffRowKind
  leftNum: number | null
  rightNum: number | null
  left: string
  right: string
}

const MAX_LINES = 8000

/** Einfacher zeilenweiser Diff (LCS) für Side-by-Side-Ansicht. */
export function diffLineArrays(oldLines: string[], newLines: string[]): DiffRow[] {
  const a = oldLines.slice(0, MAX_LINES)
  const b = newLines.slice(0, MAX_LINES)
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const rows: DiffRow[] = []
  let i = 0
  let j = 0
  let leftNum = 1
  let rightNum = 1
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      rows.push({ kind: 'same', leftNum, rightNum, left: a[i], right: b[j] })
      leftNum++
      rightNum++
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ kind: 'remove', leftNum, rightNum: null, left: a[i], right: '' })
      leftNum++
      i++
    } else {
      rows.push({ kind: 'add', leftNum: null, rightNum, left: '', right: b[j] })
      rightNum++
      j++
    }
  }
  while (i < n) {
    rows.push({ kind: 'remove', leftNum, rightNum: null, left: a[i], right: '' })
    leftNum++
    i++
  }
  while (j < m) {
    rows.push({ kind: 'add', leftNum: null, rightNum, left: '', right: b[j] })
    rightNum++
    j++
  }
  return rows
}

export function splitLines(text: string): string[] {
  if (!text) return []
  const norm = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = norm.split('\n')
  if (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}