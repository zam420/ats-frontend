import { test } from 'node:test'
import assert from 'node:assert/strict'
import { relativeColumnWidths } from '../src/views/jobPosition/docxTableWidths.ts'

test('preserves Word column proportions when tables need to shrink', () => {
  const result = relativeColumnWidths(['207.25pt', '598.5pt'])
  assert.ok(result)
  assert.ok(Math.abs(parseFloat(result[0]) - 25.72) < 0.01)
  assert.ok(Math.abs(parseFloat(result[1]) - 74.28) < 0.01)
})

test('leaves unsupported or invalid widths unchanged', () => {
  for (const widths of [[], ['', '100pt'], ['auto', '100pt'], ['50%', '50%'], ['20pt', '30px'], ['0pt', '0pt']]) {
    assert.equal(relativeColumnWidths(widths), undefined)
  }
})
