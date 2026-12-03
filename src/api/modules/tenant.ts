import http from '@/api'
import type { ResPage } from '@/api/interface'

export type SubscriptionTier = 'CORE' | 'PLUS' | 'PRO'
export interface SidebarBranding {
  subscription_tier: SubscriptionTier
  header_logo_url: string | null
  favicon_url: string | null
}
type TenantImage = 'logo' | 'header-logo' | 'banner' | 'favicon' | 'menubar-logo' | 'login-sidebar'

export interface Tenant {
  id: string
  name: string
  description: string | null
  job_board_path: string | null
  owner_id: string
  has_logo: boolean
  has_header_logo: boolean
  has_banner: boolean
  subscription_tier: SubscriptionTier
  has_favicon: boolean
  has_menubar_logo: boolean
  customize_sidebar: boolean
  has_login_sidebar: boolean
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
  subscription_tier?: SubscriptionTier
  remove_favicon?: boolean
  remove_menubar_logo?: boolean
  remove_login_sidebar?: boolean
  customize_sidebar?: boolean
  smtp_settings?: TenantSmtpSettings
}

export const getTenants = (params: Record<string, unknown>) =>
  http.get<ResPage<Tenant>>('/api/tenant/all', params)

export const getTenant = (id: string) =>
  http.get<Tenant>(`/api/tenant/${encodeURIComponent(id)}`)

export const getCurrentBrand = () =>
  http.get<Tenant>('/api/brand')

export const getCurrentSidebarBranding = () =>
  http.get<SidebarBranding>('/api/tenant/current/sidebar-branding', undefined, { noLoading: true })

export const getCurrentTenant = () =>
  http.get<Tenant>('/api/brand')

export const getCurrentTenantLogo = () =>
  http.getFile<never>('/api/tenant/current/logo', undefined, { noLoading: true })

export const getTenantImage = (id: string, type: TenantImage) =>
  http.getFile<never>(`/api/tenant/${encodeURIComponent(id)}/${type}`, undefined, { noLoading: true })

export const getCurrentBrandImage = (type: TenantImage) =>
  http.getFile<never>(`/api/brand/image/${type}`, undefined, { noLoading: true })

export const saveTenant = (data: TenantRequest, images: { logo: File | null; headerLogo: File | null; banner: File | null; favicon: File | null; menubarLogo: File | null; loginSidebar: File | null }, currentBrand = false) => {
  const form = new FormData()
  form.append('tenant', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  for (const [key, file] of Object.entries(images)) {
    if (file) form.append(key, file)
  }
  return http.post<{ id: string }>(currentBrand ? '/api/brand' : `/api/tenant/${data.id ? 'update' : 'create'}`, form)
}

export const deactivateTenant = (id: string) =>
  http.post<boolean>(`/api/tenant/deactivate/${encodeURIComponent(id)}`)
