import { csvTextFromGrid, normalizeCsvGrid, type CsvFormat } from './csv-format'

export type CsvCellCoord = { row: number; col: number }

export function sortedIndices(set: ReadonlySet<number>): number[] {
  return [...set].sort((a, b) => a - b)
}

export function toggleIndexInSet(set: Set<number>, index: number): Set<number> {
  const next = new Set(set)
  if (next.has(index)) next.delete(index)
  else next.add(index)
  return next
}

export function rangeSelectIndices(
  anchor: number,
  target: number,
  maxExclusive: number,
): Set<number> {
  const lo = Math.max(0, Math.min(anchor, target))
  const hi = Math.min(maxExclusive - 1, Math.max(anchor, target))
  const next = new Set<number>()
  for (let i = lo; i <= hi; i++) next.add(i)
  return next
}

export function sliceGrid(
  rows: string[][],
  rowIndices: number[] | null,
  colIndices: number[] | null,
): string[][] {
  if (rows.length === 0) return []
  const normalized = normalizeCsvGrid(rows)
  const maxCols = normalized[0]?.length ?? 0
  const ris =
    rowIndices && rowIndices.length > 0
      ? rowIndices
      : normalized.map((_, i) => i)
  const cis =
    colIndices && colIndices.length > 0
      ? colIndices
      : [...Array(maxCols).keys()]
  return ris.map((ri) => cis.map((ci) => normalized[ri]?.[ci] ?? ''))
}

export function csvTextForGridSelection(
  rows: string[][],
  selectedRows: ReadonlySet<number>,
  selectedCols: ReadonlySet<number>,
  format: CsvFormat,
): string {
  const rowIndices = selectedRows.size > 0 ? sortedIndices(selectedRows) : null
  const colIndices = selectedCols.size > 0 ? sortedIndices(selectedCols) : null
  if (!rowIndices && !colIndices) {
    return csvTextFromGrid(rows, format)
  }
  return csvTextFromGrid(sliceGrid(rows, rowIndices, colIndices), format)
}

export function deleteRowsFromGrid(rows: string[][], rowIndices: readonly number[]): string[][] {
  if (rowIndices.length === 0) return rows
  const drop = new Set(rowIndices)
  const next = rows.filter((_, i) => !drop.has(i))
  if (next.length === 0) {
    const width = Math.max(1, rows[0]?.length ?? 1)
    return [Array(width).fill('')]
  }
  return normalizeCsvGrid(next)
}

export function deleteColsFromGrid(rows: string[][], colIndices: readonly number[]): string[][] {
  if (colIndices.length === 0) return rows
  const drop = new Set(colIndices)
  const next = rows.map((row) => row.filter((_, ci) => !drop.has(ci)))
  if (next.every((r) => r.length === 0)) {
    return rows.length > 0 ? rows.map(() => ['']) : [['']]
  }
  return normalizeCsvGrid(next)
}

export function findCellMatches(rows: string[][], query: string): CsvCellCoord[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const matches: CsvCellCoord[] = []
  for (let ri = 0; ri < rows.length; ri++) {
    const row = rows[ri] ?? []
    for (let ci = 0; ci < row.length; ci++) {
      if ((row[ci] ?? '').toLowerCase().includes(q)) matches.push({ row: ri, col: ci })
    }
  }
  return matches
}

export function cellMatchKey(coord: CsvCellCoord): string {
  return `${coord.row}:${coord.col}`
}