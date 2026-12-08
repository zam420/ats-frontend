import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import ExcelJS from 'exceljs'
import { createCandidateWorkbook } from '../src/views/candidates/export.ts'
import { filterCandidates } from '../src/views/candidates/directory.ts'

const columns = [
  { key: 'name', label: 'Name' },
  { key: 'resume_name', label: 'CV' },
  { key: 'job_title', label: 'Applied for Job' },
  { key: 'job_status_label', label: 'Job Status' },
  { key: 'job_department', label: 'Job Department' },
  { key: 'rejected_stage', label: 'Rejected Stage' },
  { key: 'rejection_reason', label: 'Rejection Reason' },
  { key: 'potential_future_hire', label: 'Potential Future Hire' }
]

async function readWorkbook(workbook) {
  const result = new ExcelJS.Workbook()
  await result.xlsx.load(await workbook.xlsx.writeBuffer())
  return result.getWorksheet('Candidates')
}

test('exports the filtered, sorted page with its columns and text values', async () => {
  const rows = ['Zara', 'Ada', 'Beth'].map(name => ({
    name, resume_name: 'cv.pdf', job_title: 'Engineer', job_status: 1, job_status_label: 'Open', job_department: 'Engineering',
    current_location: 'London', rejected_stage: '=Screening', rejection_reason: 'Timing', potential_future_hire: 'Yes'
  }))
  const visible = filterCandidates(rows, {
    current_location: 'London', order_by: 'name', order: 1, page_num: 2, page_size: 1
  }).data_list
  const sheet = await readWorkbook(createCandidateWorkbook(columns, visible, () => 'Open'))
  assert.deepEqual(sheet.getRow(1).values.slice(1), columns.map(column => column.label))
  assert.deepEqual(sheet.getRow(2).values.slice(1), ['Beth', 'cv.pdf', 'Engineer (Open)', 'Open', 'Engineering', '=Screening', 'Timing', 'Yes'])
  assert.equal(sheet.rowCount, 2)
  assert.equal(sheet.getCell('F2').type, ExcelJS.ValueType.String)
})

test('exports an empty page and keeps formula-like values as strings', async () => {
  const empty = await readWorkbook(createCandidateWorkbook(columns, [], () => 'Open'))
  assert.equal(empty.rowCount, 1)
  const rows = ['=1+1', '+123', '-123', '@name'].map(name => ({
    name, resume_name: '', job_title: 'Job', job_status: 1, rejected_stage: '', potential_future_hire: ''
  }))
  const sheet = await readWorkbook(createCandidateWorkbook(columns, rows, () => 'Open'))
  rows.forEach((row, index) => {
    const cell = sheet.getCell(`A${index + 2}`)
    assert.equal(cell.type, ExcelJS.ValueType.String)
    assert.equal(cell.value, row.name)
  })
})
