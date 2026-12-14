import type { TalentPoolCandidate, TalentPoolSearchView } from '@/api/modules/talentPool'

export function parseTalentPoolPage(value: unknown, expectedPage: number, pageSize: number) {
  if (!value || typeof value !== 'object') throw new Error('Invalid talent pool response')
  const page = value as Record<string, unknown>
  if (!Array.isArray(page.data_list) || page.data_list.length > pageSize
      || !Number.isSafeInteger(page.total_count) || (page.total_count as number) < page.data_list.length
      || page.page_num !== expectedPage) {
    throw new Error('Invalid talent pool response')
  }
  const seen = new Set<string>()
  const candidates: TalentPoolCandidate[] = page.data_list.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid talent pool candidate')
    const row = item as Record<string, unknown>
    if (typeof row.id !== 'string' || !/^[A-Za-z0-9]{1,128}$/.test(row.id) || seen.has(row.id)
        || typeof row.name !== 'string' || typeof row.email !== 'string' || typeof row.phone !== 'string'
        || typeof row.current_location !== 'string' || typeof row.resume_name !== 'string'
        || (row.cv_title !== null && typeof row.cv_title !== 'string')
        || (row.ai_evaluation !== null && typeof row.ai_evaluation !== 'string')) {
      throw new Error('Invalid talent pool candidate')
    }
    seen.add(row.id)
    return {
      id: row.id, name: row.name, email: row.email, phone: row.phone,
      current_location: row.current_location, resume_name: row.resume_name,
      cv_title: row.cv_title as string | null, ai_evaluation: row.ai_evaluation as string | null
    }
  })
  return { candidates, total: page.total_count as number }
}

export function parseTalentPoolSearch(value: unknown): TalentPoolSearchView {
  if (!value || typeof value !== 'object') throw new Error('Invalid talent pool search response')
  const search = value as Record<string, unknown>
  const statuses = ['QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED']
  const stages = ['VERIFYING_SOURCES', 'RETRIEVING_AND_RERANKING', 'VALIDATING_SHORTLIST',
    'ASSESSING', 'VALIDATING_RESULTS']
  const failures = ['PIPELINE_ERROR', 'SERVICE_UNAVAILABLE', 'REJECTED', 'CANCELLED', 'INTERRUPTED',
    'STALE_SOURCE', 'JOB_UNAVAILABLE']
  if (!statuses.includes(search.status as string)
      || (search.stage !== null && !stages.includes(search.stage as string))
      || (search.failure !== null && !failures.includes(search.failure as string))
      || (search.job_id !== null && (typeof search.job_id !== 'string'
        || !/^[A-Za-z0-9]{1,128}$/.test(search.job_id)))
      || !Array.isArray(search.results) || search.results.length > 10
      || (search.status === 'FAILED') !== (search.failure !== null)
      || (search.status !== 'SUCCEEDED' && search.results.length !== 0)
      || (search.status === 'SUCCEEDED' && search.stage !== 'VALIDATING_RESULTS')
      || (search.status === 'FAILED' && search.stage !== null)) {
    throw new Error('Invalid talent pool search response')
  }
  const seen = new Set<string>()
  const results = search.results.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid talent pool search result')
    const result = item as Record<string, unknown>
    const candidate = result.candidate as Record<string, unknown> | null
    if (!candidate || typeof candidate !== 'object' || typeof candidate.id !== 'string'
        || !/^[A-Za-z0-9]{1,128}$/.test(candidate.id) || seen.has(candidate.id)
        || typeof candidate.name !== 'string' || typeof candidate.email !== 'string'
        || typeof candidate.phone !== 'string' || typeof candidate.current_location !== 'string'
        || typeof candidate.resume_name !== 'string'
        || (candidate.cv_title !== null && typeof candidate.cv_title !== 'string')
        || (candidate.ai_evaluation !== null && typeof candidate.ai_evaluation !== 'string')
        || typeof result.explanation !== 'string') {
      throw new Error('Invalid talent pool search result')
    }
    seen.add(candidate.id)
    return {
      candidate: {
        id: candidate.id, name: candidate.name, email: candidate.email, phone: candidate.phone,
        current_location: candidate.current_location, resume_name: candidate.resume_name,
        cv_title: candidate.cv_title as string | null,
        ai_evaluation: candidate.ai_evaluation as string | null
      },
      explanation: result.explanation
    }

  })
  return {
    job_id: search.job_id as string | null, status: search.status as TalentPoolSearchView['status'],
    stage: search.stage as string | null, failure: search.failure as string | null, results
  }
}

export function searchReason(explanation: string) {
  return (explanation.match(/[^.!?。！？]+[.!?。！？]*(?:["”']+)?/g) ?? []).slice(0, 8).join('').trim()
}
