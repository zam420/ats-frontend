import http from '@/api'
import type { ResPage } from '@/api/interface'

export interface Tenant {
  id: string
  name: string
  description: string | null
  job_board_path: string | null
  owner_id: string
  has_logo: boolean
  has_header_logo: boolean
  has_banner: boolean
  smtp_settings: Omit<TenantSmtpSettings, 'password'> & { has_password: boolean } | null
}

export interface TenantSmtpSettings {
  host: string
  port: number | null
  username: string
  security: 'STARTTLS' | 'TLS' | 'NONE'
  password: string
}

export interface TenantRequest {
  id?: string
  name: string
  description: string
  job_board_path: string | null
  smtp_settings?: TenantSmtpSettings
}

export const getTenants = (params: Record<string, unknown>) =>
  http.get<ResPage<Tenant>>('/api/tenant/all', params)

export const getTenant = (id: string) =>
  http.get<Tenant>(`/api/tenant/${encodeURIComponent(id)}`)

export const getCurrentBrand = () =>
  http.get<Tenant>('/api/brand')

export const getCurrentTenant = () =>
  http.get<Tenant>('/api/brand')

export const getCurrentTenantLogo = () =>
  http.getFile<never>('/api/tenant/current/logo', undefined, { noLoading: true })

export const getTenantImage = (id: string, type: 'logo' | 'header-logo' | 'banner') =>
  http.getFile<never>(`/api/tenant/${encodeURIComponent(id)}/${type}`, undefined, { noLoading: true })

export const getCurrentBrandImage = (type: 'logo' | 'header-logo' | 'banner') =>
  http.getFile<never>(`/api/brand/image/${type}`, undefined, { noLoading: true })

export const saveTenant = (data: TenantRequest, images: { logo: File | null; headerLogo: File | null; banner: File | null }, currentBrand = false) => {
  const form = new FormData()
  form.append('tenant', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  for (const [key, file] of Object.entries(images)) {
    if (file) form.append(key, file)
  }
  return http.post<{ id: string }>(currentBrand ? '/api/brand' : `/api/tenant/${data.id ? 'update' : 'create'}`, form)
}

export const deactivateTenant = (id: string) =>
  http.post<boolean>(`/api/tenant/deactivate/${encodeURIComponent(id)}`)
