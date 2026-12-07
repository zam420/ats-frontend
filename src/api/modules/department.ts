import http from '@/api'

export interface Department {
  id: string
  name: string
  description: string | null
  parent_department_public_id: string | null
}

export const getDepartments = () => http.get<Department[]>('/api/department/all')
export const getJobDepartments = () => http.get<Department[]>('/api/department/job-options')
export const getDepartmentBrand = () => http.get<{ name: string }>('/api/department/brand')

export interface DepartmentRequest {
  id?: string
  name: string
  description: string | null
  parent_id?: string | null
}

export const createDepartment = (data: DepartmentRequest) => http.post<{ id: string }>('/api/department/create', data)
export const updateDepartment = (data: DepartmentRequest) => http.post<{ id: string }>('/api/department/update', data)
export const deleteDepartment = (id: string) => http.post<boolean>(`/api/department/deactivate/${encodeURIComponent(id)}`)
