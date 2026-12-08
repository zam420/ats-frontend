import type { CandidateDirectoryItem } from '@/api/modules/candidatePipeline'

export type CandidateTab = 'inProgress' | 'onboarded' | 'closed' | 'future'
export type CandidateRow = CandidateDirectoryItem & {
  job_status_label: string
  applied_on: string
  application_stage: string
  rejected_stage: string
  potential_future_hire: string
}

export function candidateMatchesTab(candidate: CandidateDirectoryItem, tab: CandidateTab) {
  if (tab === 'closed') return candidate.closed
  if (tab === 'future') return candidate.closed && candidate.consider_for_other_openings === true
  return !candidate.closed && (tab === 'onboarded'
    ? candidate.stage_type === 'ONBOARDED' : candidate.stage_type !== 'ONBOARDED')
}

export function filterCandidates(rows: CandidateRow[], params: Record<string, unknown>) {
  const keys: (keyof CandidateRow)[] = ['name', 'email', 'phone', 'current_location',
    'job_title', 'job_status_label', 'job_department', 'applied_on', 'application_stage', 'rejected_stage', 'potential_future_hire']
  return filterDirectoryRows(rows, params, keys)
}

export function filterDirectoryRows<T extends { created_at: string }>(
  rows: T[], params: Record<string, unknown>, keys: (keyof T)[],
  sortValues: Partial<Record<keyof T, (row: T) => string | number>> = {}
) {
  const filtered = rows.filter(row => keys.every(key => {
    const term = params[String(key)]
    return typeof term !== 'string' || !term.trim()
      || String(row[key] ?? '').toLocaleLowerCase().includes(term.trim().toLocaleLowerCase())
  }))
  const sortKey = params.order_by
  if (typeof sortKey === 'string' && (keys.includes(sortKey as keyof T) || Object.hasOwn(sortValues, sortKey))) {
    const key = sortKey as keyof T
    const direction = params.order === 1 ? 1 : -1
    filtered.sort((a, b) => {
      const value = sortValues[key]
      const first = value ? value(a) : key === 'applied_on' ? a.created_at : String(a[key] ?? '')
      const second = value ? value(b) : key === 'applied_on' ? b.created_at : String(b[key] ?? '')
      return direction * (typeof first === 'number' && typeof second === 'number' ? first - second
        : String(first).localeCompare(String(second), undefined, { sensitivity: 'base', numeric: true }))
    })
  }
  const page = Math.max(1, Number(params.page_num) || 1)
  const size = Math.max(1, Number(params.page_size) || 100)
  return { data_list: filtered.slice((page - 1) * size, page * size), total_count: filtered.length }
}
