import ExcelJS from 'exceljs'
import type { CandidateRow } from './directory'

export function createCandidateWorkbook(
  columns: { key: keyof CandidateRow; label: string }[],
  rows: CandidateRow[],
  statusLabel: (status: number) => string
) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Candidates')
  sheet.addRow(columns.map(column => column.label))
  for (const row of rows) {
    sheet.addRow(columns.map(column => {
      if (column.key === 'job_title') return `${row.job_title} (${statusLabel(row.job_status)})`
      return String(row[column.key] ?? '')
    }))
  }
  return workbook
}
