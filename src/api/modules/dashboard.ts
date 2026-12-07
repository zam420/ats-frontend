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

export interface HraDashboard {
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
}

export const getStatisticsPeriods = () => http.get<StatisticsPeriod[]>('/api/dashboard/periods')
export const getHraDashboard = (period: number) => http.get<HraDashboard>('/api/dashboard/hra', { period })
