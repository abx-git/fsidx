export type CsvFormat = {
  delimiter: string
  quote: string
}

export const DEFAULT_CSV_FORMAT: CsvFormat = { delimiter: ',', quote: '"' }

function countDelimiterOutsideQuotes(line: string, delimiter: string, quote: string): number {
  let count = 0
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === quote) {
      if (inQuotes && line[i + 1] === quote) {
        i++
        continue
      }
      inQuotes = !inQuotes
      continue
    }
    if (!inQuotes && ch === delimiter) count++
  }
  return count
}

/** Heuristik für Delimiter anhand der ersten nicht-leeren Zeile. */
export function guessCsvDelimiter(sampleLine: string, quote = '"'): string {
  const candidates = [',', ';', '\t']
  let best = ','
  let bestCount = -1
  for (const d of candidates) {
    const n = countDelimiterOutsideQuotes(sampleLine, d, quote)
    if (n > bestCount) {
      bestCount = n
      best = d
    }
  }
  return best
}

function needsQuoting(value: string, format: CsvFormat): boolean {
  return (
    value.includes(format.delimiter) ||
    value.includes(format.quote) ||
    value.includes('\n') ||
    value.includes('\r')
  )
}

export function serializeCsvRow(fields: string[], format: CsvFormat): string {
  const { delimiter, quote } = format
  return fields
    .map((raw) => {
      const value = raw ?? ''
      if (!needsQuoting(value, format)) return value
      const escaped = value.split(quote).join(quote + quote)
      return `${quote}${escaped}${quote}`
    })
    .join(delimiter)
}

export function serializeCsv(rows: string[][], format: CsvFormat = DEFAULT_CSV_FORMAT): string {
  if (rows.length === 0) return ''
  return rows.map((row) => serializeCsvRow(row, format)).join('\n')
}

type ParseState = {
  rows: string[][]
  row: string[]
  field: string
  inQuotes: boolean
}

function pushField(state: ParseState): void {
  state.row.push(state.field)
  state.field = ''
}

function pushRow(state: ParseState): void {
  pushField(state)
  state.rows.push(state.row)
  state.row = []
}

/** RFC-4180-nahe CSV-Zeilenfolge parsen (ein Delimiter, ein Quote-Zeichen). */
export function parseCsv(text: string, format: CsvFormat = DEFAULT_CSV_FORMAT): string[][] {
  const { delimiter, quote } = format
  const state: ParseState = {
    rows: [],
    row: [],
    field: '',
    inQuotes: false,
  }

  const input = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (ch === quote) {
      if (state.inQuotes && input[i + 1] === quote) {
        state.field += quote
        i++
        continue
      }
      state.inQuotes = !state.inQuotes
      continue
    }
    if (!state.inQuotes && ch === delimiter) {
      pushField(state)
      continue
    }
    if (!state.inQuotes && ch === '\n') {
      pushRow(state)
      continue
    }
    state.field += ch
  }

  if (state.field.length > 0 || state.row.length > 0 || state.inQuotes) {
    pushRow(state)
  } else if (input.endsWith('\n') && state.rows.length > 0) {
    pushRow({ ...state, field: '', row: [] })
  }

  return state.rows
}

export function normalizeCsvGrid(rows: string[][]): string[][] {
  const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0)
  if (maxCols === 0) return rows.length ? [[]] : []
  return rows.map((row) => {
    if (row.length >= maxCols) return row
    return [...row, ...Array(maxCols - row.length).fill('')]
  })
}

export function gridFromCsvText(text: string, format: CsvFormat): string[][] {
  const rows = parseCsv(text, format)
  return normalizeCsvGrid(rows)
}

export function csvTextFromGrid(rows: string[][], format: CsvFormat): string {
  return serializeCsv(normalizeCsvGrid(rows), format)
}