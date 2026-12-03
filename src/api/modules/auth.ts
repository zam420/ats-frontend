import axios from 'axios'
import { getSelectedLocale } from '@/language/locale'
import type { ResultData } from '@/api/interface'

// The /auth endpoints return plain payloads (not the ApiResult wrapper), so they bypass the shared interceptors.
const authHttp = axios.create({
  baseURL: import.meta.env.VITE_API_URL as string,
  timeout: 60000,
  // Needed for the browser to store and send the HttpOnly refresh-token cookie
  withCredentials: true
})

authHttp.interceptors.request.use(config => {
  config.headers.set('Accept-Language', getSelectedLocale())
  return config
})

export interface LoginReq {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterReq {
  userName: string
  password: string
  email: string
  firstName?: string
  lastName?: string
}

export interface LoginRes {
  email: string
  accessToken: string
  activationRequired: boolean
}

// The backend returns errors as { error, code, category, timestamp }
const extractMessage = (data: any): string | undefined => data?.error || undefined

// The backend serializes JSON in snake_case (property-naming-strategy: SNAKE_CASE in application.yml)
const request = async (url: string, data: object): Promise<LoginRes> => {
  try {
    const res = await authHttp.post(url, data)
    if (!res.data?.access_token) {
      throw new Error(extractMessage(res.data) || 'Request failed')
    }
    return {
      email: res.data.email,
      accessToken: res.data.access_token,
      activationRequired: !!res.data.activation_required
    }
  } catch (e: any) {
    throw new Error(extractMessage(e?.response?.data) || e?.message || 'Request failed')
  }
}
export const loginApi = (data: LoginReq) =>
  request('/api/auth/login', { email: data.email, password: data.password, remember_me: !!data.rememberMe })

export const registerApi = (data: RegisterReq) =>
  request('/api/auth/register', {
    user_name: data.userName,
    email: data.email,
    password: data.password,
    first_name: data.firstName,
    last_name: data.lastName
  })

export interface ResetPasswordReq {
  email: string
  resetCode: string
  newPassword: string
}

// These endpoints return an empty body on success
const postNoResult = async (url: string, data: object): Promise<void> => {
  try {
    await authHttp.post(url, data)
  } catch (e: any) {
    throw new Error(extractMessage(e?.response?.data) || e?.message || 'Request failed')
  }
}

export const forgotPasswordApi = (email: string) => postNoResult('/api/auth/forgotPassword', { email })

export const validateInvitationApi = async (token: string): Promise<string> => {
  const res = await authHttp.post('/api/auth/invitation/validate', { token })
  if (!res.data?.success || typeof res.data.result !== 'string') throw new Error('Invalid invitation response')
  return res.data.result
}

export const acceptInvitationApi = async (token: string, password: string): Promise<void> => {
  const res = await authHttp.post('/api/auth/invitation/accept', { token, password })
  if (!res.data?.success) throw new Error('Invalid invitation response')
}

export const resetPasswordApi = (data: ResetPasswordReq) =>
  postNoResult('/api/auth/resetPassword', {
    email: data.email,
    reset_code: data.resetCode,
    new_password: data.newPassword
  })

export const refreshApi = () => request('/api/auth/refresh', {})

export const activateApi = (email: string, activationCode: string) =>
  postNoResult('/api/auth/activate', { email, activation_code: activationCode })

export const getTenantLoginPath = async (accessToken: string): Promise<string | null> => {
  const res = await authHttp.get<ResultData<string>>('/api/auth/tenant-login-path', {
    headers: { Authorization: accessToken },
    timeout: 10000
  })
  if (!res.data?.success || (res.data.result != null &&
      (typeof res.data.result !== 'string' || !/^[a-z0-9-]{3,50}$/.test(res.data.result)))) {
    throw new Error('Invalid tenant login path response')
  }
  return res.data.result ?? null
}

export const logoutApi = () => authHttp.post('/api/auth/logout', {}).catch(() => undefined)
