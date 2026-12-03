import http from '@/api'
import axios from 'axios'
import type { ResPage, ResultData } from '@/api/interface'
import type JobPosition from '@/api/interface/jobPosition'
import type { ScreeningQuestion } from '@/api/interface/screeningQuestionsForm'

export interface CandidateJobSummary {
  id: string
  title: string
  company_name: string
  company_has_logo: boolean
  company_logo_url: string | null
  published_at: string | null
  applied_at?: string | null
  short_description: string | null
  employment_type: number
  work_arrangement_type: number
  work_location: number[]
}

export interface CandidateJob extends Omit<CandidateJobSummary, 'short_description'> {
  company_id: string
  description: string
  application_questions_display_mode: number | 'WITH_DESCRIPTION' | 'SEPARATE_TABS'
  screening_questions: Array<ScreeningQuestion & { id: string }> | null
}

export interface CandidateApplication extends CandidateJobSummary {
  application_id: string
  applied_at: string
  can_view_job: boolean
}

export interface ApplicationData {
  first_name: string
  last_name: string
  preferred_name: string
  email: string
  country_code: string
  phone_number: string
  current_location: string
  answers: { question_id: string; values: string[] }[]
}

export const submitApplication = (id: string, data: ApplicationData, resume: File) => {
  const body = new FormData()
  body.append('application', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  body.append('resume', resume)
  return http.post<string>(`/api/applications/submit/${encodeURIComponent(id)}`, body)
}

export const getJobs = (params: object) => http.get<ResPage<CandidateJobSummary>>('/api/jobs/all', params, { preserveHtml: true })
export const getApplications = (params: object) => http.get<ResPage<CandidateApplication>>('/api/applications/all', params, { preserveHtml: true })
export const getJobsFilters = () => http.get<JobPosition.JobSearchFields>('/api/jobs/filters')
export const getJob = (id: string) => http.get<CandidateJob>(`/api/jobs/${encodeURIComponent(id)}`, undefined, { preserveHtml: true })
export const resolveJobLogoUrl = (url: string) =>
  new URL(url, new URL(import.meta.env.VITE_API_URL || '/', window.location.origin)).href

const publicBoardUrl = (path: string) => `/api/public/job-boards/${encodeURIComponent(path)}`
export interface PublicJobBoard { name: string; header_logo_url: string | null; banner_url: string | null; favicon_url: string | null; subscription_tier: 'CORE' | 'PLUS' | 'PRO'; menubar_logo_url: string | null; login_sidebar_url: string | null }
export const getPublicBoard = (path: string) => http.get<PublicJobBoard>(publicBoardUrl(path))
export const getPublicBoardForAuth = async (path: string) => {
  const response = await axios.get<ResultData<PublicJobBoard>>(publicBoardUrl(path), {
    baseURL: import.meta.env.VITE_API_URL as string,
    timeout: 10000
  })
  return response.data
}
export const getPublicBoardFilters = (path: string) => http.get<JobPosition.JobSearchFields>(`${publicBoardUrl(path)}/filters`)
export const getPublicBoardJobs = (path: string, params: object) =>
  http.get<ResPage<CandidateJobSummary>>(`${publicBoardUrl(path)}/jobs`, params, { preserveHtml: true })
export const getPublicBoardJob = (path: string, id: string) =>
  http.get<CandidateJob>(`${publicBoardUrl(path)}/jobs/${encodeURIComponent(id)}`, undefined, { preserveHtml: true })
export const submitPublicApplication = (path: string, id: string, data: ApplicationData, resume: File) => {
  const body = new FormData()
  body.append('application', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  body.append('resume', resume)
  return http.post<string>(`${publicBoardUrl(path)}/jobs/${encodeURIComponent(id)}/apply`, body)
}
