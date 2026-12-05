import http from '@/api'
import axios from 'axios'
import type { ResPage, ResultData } from '@/api/interface'

export type SubscriptionTier = 'CORE' | 'PLUS' | 'PRO'
export type SmtpSecurityType = 'STARTTLS' | 'TLS' | 'NONE'
export interface EnumOption<T extends string> {
  id: number
  name: string
  code: T
  description: string
}
export interface TenantFilters {
  subscription_tiers: EnumOption<SubscriptionTier>[]
  smtp_security_types: EnumOption<SmtpSecurityType>[]
}
export interface SidebarBranding {
  subscription_tier: SubscriptionTier
  header_logo_url: string | null
  favicon_url: string | null
}
export interface PublicBranding {
  name: string
  favicon_url: string | null
  menubar_logo_url: string | null
  login_sidebar_url: string | null
}
type TenantImage = 'logo' | 'header-logo' | 'banner' | 'favicon' | 'menubar-logo' | 'login-sidebar' | 'email-header-banner' | 'email-footer-banner'

export interface Tenant {
  id: string
  name: string
  description: string | null
  job_board_path: string | null
  job_board_enabled: boolean
  owner_id: string
  has_logo: boolean
  has_header_logo: boolean
  has_banner: boolean
  has_email_header_banner: boolean
  email_header_banner_enabled: boolean
  has_email_footer_banner: boolean
  email_footer_banner_enabled: boolean
  subscription_tier: SubscriptionTier
  has_favicon: boolean
  has_menubar_logo: boolean
  customize_sidebar: boolean
  has_login_sidebar: boolean
  smtp_accounts: Array<Omit<TenantSmtpSettings, 'password'> & { id: string; has_password: boolean }>
}

export interface TenantSmtpSettings {
  id?: string
  host: string
  port: number | null
  username: string
  security: SmtpSecurityType
  password: string
}

export interface TenantRequest {
  id?: string
  name: string
  description: string
  job_board_path: string | null
  job_board_enabled?: boolean
  subscription_tier?: SubscriptionTier
  remove_favicon?: boolean
  remove_menubar_logo?: boolean
  remove_login_sidebar?: boolean
  customize_sidebar?: boolean
  email_header_banner_enabled?: boolean
  email_footer_banner_enabled?: boolean
  remove_email_header_banner?: boolean
  remove_email_footer_banner?: boolean
  smtp_accounts?: TenantSmtpSettings[]
}

export const getTenantFilters = () => http.get<TenantFilters>('/api/tenant/filters')

export const getTenants = (params: Record<string, unknown>) =>
  http.get<ResPage<Tenant>>('/api/tenant/all', params)

export const getTenant = (id: string) =>
  http.get<Tenant>(`/api/tenant/${encodeURIComponent(id)}`)

export const getCurrentBrand = () =>
  http.get<Tenant>('/api/brand')

export const getPublicBranding = async (path: string) => {
  const response = await axios.get<ResultData<PublicBranding>>(`/api/public/branding/${encodeURIComponent(path)}`, {
    baseURL: import.meta.env.VITE_API_URL as string,
    timeout: 10000
  })
  return response.data
}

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

export const saveTenant = (data: TenantRequest, images: { logo: File | null; headerLogo: File | null; banner: File | null; favicon: File | null; menubarLogo: File | null; loginSidebar: File | null; emailHeaderBanner?: File | null; emailFooterBanner?: File | null }, currentBrand = false) => {
  const form = new FormData()
  form.append('tenant', new Blob([JSON.stringify(data)], { type: 'application/json' }))
  for (const [key, file] of Object.entries(images)) {
    if (file) form.append(key, file)
  }
  return http.post<{ id: string }>(currentBrand ? '/api/brand' : `/api/tenant/${data.id ? 'update' : 'create'}`, form)
}

export const deactivateTenant = (id: string) =>
  http.post<boolean>(`/api/tenant/deactivate/${encodeURIComponent(id)}`)

export interface SmtpTestBanners {
  emailHeaderBannerEnabled: boolean
  emailFooterBannerEnabled: boolean
  removeEmailHeaderBanner: boolean
  removeEmailFooterBanner: boolean
  emailHeaderBanner: File | null
  emailFooterBanner: File | null
}

export const testTenantSmtp = (account: TenantSmtpSettings, id: string | undefined, currentBrand: boolean, banners?: SmtpTestBanners) => {
  const url = currentBrand ? '/api/brand/smtp-test' : id ? `/api/tenant/${encodeURIComponent(id)}/smtp-test` : '/api/tenant/smtp-test'
  if (!banners) return http.post<{ sent: boolean; reason: string | null }>(url, account)
  const body = new FormData()
  body.append('test', new Blob([JSON.stringify({
    account,
    email_header_banner_enabled: banners.emailHeaderBannerEnabled,
    email_footer_banner_enabled: banners.emailFooterBannerEnabled,
    remove_email_header_banner: banners.removeEmailHeaderBanner,
    remove_email_footer_banner: banners.removeEmailFooterBanner
  })], { type: 'application/json' }))
  if (banners.emailHeaderBanner) body.append('emailHeaderBanner', banners.emailHeaderBanner)
  if (banners.emailFooterBanner) body.append('emailFooterBanner', banners.emailFooterBanner)
  return http.post<{ sent: boolean; reason: string | null }>(url, body)
}
