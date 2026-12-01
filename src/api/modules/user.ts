import http from '@/api'
import User from '../interface/user'

/**
 * @name 用户模块
 */

// 获取用户信息
export const getUserInfoApi = () => {
  return http.get<User.UserInfo[]>('api/user/getUserInfo')
}

// 通过 role code 获取 用户列表
export const getUserListByRole = (data: { role: string }) => {
  return http.get<User.UserInfo[]>('/api/user/listUserByRole', data)
}

// 获取内部员工用户列表
export const getInnerUserList = () => {
  return http.get<User.EmailUser[]>('/api/user/listInnerUser')
}

export const lockUser = (data: { id: string; reason?: string }) => http.post<boolean>('/api/user/lock', data)
export const unlockUser = (id: string) => http.post<boolean>('/api/user/unlock', { id })

export interface UpdateUserManagementRequest {
  id: string
  first_name: string
  last_name: string
  role: number
}

export const updateUserManagement = (data: UpdateUserManagementRequest) => {
  return http.post<{ id: string }>('/api/user/update', data)
}

export interface UserManagementTenant {
  id: string
  name: string
}

export interface UserRoleOption {
  id: number
  name: string
  code: string
  description: string | null
}

export const getUserRoleOptions = () => http.get<UserRoleOption[]>('/api/user/filters')

export const getUserManagementTenants = () => http.get<UserManagementTenant[]>('/api/tenant/list')

export interface InviteUserRequest {
  first_name: string
  last_name: string
  email: string
  role: number
  tenant_id?: string
}

export const inviteUser = (data: InviteUserRequest) => http.post<boolean>('/api/auth/invite', data)
export const resendInvitation = (id: string) =>
  http.post<boolean>(`/api/auth/invite/${encodeURIComponent(id)}/resend`, {})

// 获取用户配置的筛选
export const getUserSettings = (type: number) => {
  return http.get<User.UserSetting>('/api/user/getUserSettings', { type })
}

// 保存用户配置的筛选
export const saveUserSettings = (data: User.UserSetting) => {
  return http.post<boolean>('/api/user/saveUserSettings', data)
}