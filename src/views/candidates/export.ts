import ExcelJS from 'exceljs'
import type { CandidateRow } from './directory'

export function createDirectoryWorkbook<T>(
  sheetName: string,
  columns: { key: keyof T; label: string }[],
  rows: T[],
  formatCell: (row: T, key: keyof T) => string = (row, key) => String(row[key] ?? '')
) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(sheetName)
  sheet.addRow(columns.map(column => column.label))
  for (const row of rows) {
    sheet.addRow(columns.map(column => formatCell(row, column.key)))
  }
  return workbook
}

export function createCandidateWorkbook(
  columns: { key: keyof CandidateRow; label: string }[],
  rows: CandidateRow[],
  statusLabel: (status: number) => string
) {
  return createDirectoryWorkbook('Candidates', columns, rows, (row, key) =>
    key === 'job_title' ? `${row.job_title} (${statusLabel(row.job_status)})` : String(row[key] ?? ''))
}
