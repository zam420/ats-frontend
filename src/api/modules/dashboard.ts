import http from '@/api'

export interface StatisticsPeriod {
  id: number
  name: string
}

export interface DashboardChange {
  count: number
  difference: number | null
  percentage: number | null
}

export interface EvaluationCounts {
  completed: number
  pending_schedules: number
  scheduled: number
  awaiting_feedback: number
  pending_hiring_decision: number
}

export interface DashboardData {
  new_jobs: DashboardChange
  active_jobs: number
  closed_jobs: DashboardChange
  new_candidates: DashboardChange
  active_applications: number
  stages: { name: string; count: number }[]
  rejected: number
  offer_cancelled: number
  not_joined: number
  onboarded: number
  evaluations: EvaluationCounts
  my_interviews: EvaluationCounts
}

export const getStatisticsPeriods = () => http.get<StatisticsPeriod[]>('/api/dashboard/periods')
export const getHraDashboard = (period: number) => http.get<DashboardData>('/api/dashboard/hra', { period })
export const getRecruiterDashboard = (period: number) => http.get<DashboardData>('/api/dashboard/recruiter', { period })
export const getHiringManagerDashboard = (period: number) => http.get<DashboardData>('/api/dashboard/hiring-manager', { period })
