// CSV for the Report page's downloads. Pure and import-free (tested).
// Excel-safe: a UTF-8 byte-order mark so accented names open correctly,
// RFC 4180 quoting, and text cells that a spreadsheet would run as a formula
// (starting with =, +, -, @, tab or carriage return) neutralized with a
// leading apostrophe. Numbers stay numbers.

export const BOM = '\uFEFF'

const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  let text = String(value)
  if (FORMULA_START.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** A whole file: BOM, header row, data rows, CRLF line ends (what Excel expects). */
export function toCsv(headers: readonly string[], rows: readonly (readonly unknown[])[]): string {
  return BOM + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
