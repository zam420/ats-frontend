import http from '@/api'
import type { ResPage } from '@/api/interface'
import axios from 'axios'

export interface TalentPoolCandidate {
  id: string
  name: string
  email: string
  phone: string
  current_location: string
  cv_title: string | null
  resume_name: string
  ai_evaluation: string | null
}

export interface TalentPoolJob { id: string; title: string }
export interface TalentPoolSearchResult {
  candidate: TalentPoolCandidate
  explanation: string
}
export interface TalentPoolSearchView {
  job_id: string | null
  status: 'QUEUED' | 'RUNNING' | 'SUCCEEDED' | 'FAILED'
  stage: string | null
  failure: string | null
  results: TalentPoolSearchResult[]
}

export const getTalentPoolCandidates = (page_num: number, page_size: number, filters: Record<string, unknown> = {}) =>
  http.get<ResPage<TalentPoolCandidate>>('/api/talent-pool/candidates', { ...filters, page_num, page_size }, { noLoading: true })

export const getTalentPoolResume = (id: string) =>
  http.getFile(`/api/talent-pool/candidates/${encodeURIComponent(id)}/resume`, undefined, { noLoading: true })

export const getTalentPoolOpenJobs = () =>
  http.get<TalentPoolJob[]>('/api/talent-pool/open-jobs', undefined, { noLoading: true })

export const submitTalentPoolSearch = (request: { query?: string; job_id?: string }) =>
  http.post<{ id: string; status: 'QUEUED' | 'RUNNING' }>('/api/talent-pool/searches', request, { noLoading: true })

export const isTalentPoolSearchNotFound = (error: unknown) =>
  axios.isAxiosError<{ code?: number; success?: boolean; message?: string }>(error) && error.response?.status === 404
  && error.response.data?.code === 1001 && error.response.data?.success === false
  && error.response.data?.message === 'Talent Pool search not found'

export const getTalentPoolSearch = (id: string) =>
  http.get<TalentPoolSearchView>(`/api/talent-pool/searches/${encodeURIComponent(id)}`, undefined,
    { noLoading: true, suppressErrorToast: isTalentPoolSearchNotFound })
