import http from '@/api'
import EmailTemplate from '../interface/emailTemplate'
import { ResPage, ResultCreate, SearchStatusInfo } from '../interface'

/**
 * @name Email Template 模块
 */

// 获取 Email Template 的列表
export const getEmailTemplateList = (params: SearchStatusInfo) => {
  return http.get<ResPage<EmailTemplate.EmailInfo>>('/api/emailTemplate/list', params)
}

export const getAllEmailTemplates = (params: Record<string, any>) => {
  return http.get<EmailTemplate.ListInfo[]>('/api/emailtemplate/all', params)
}

export const getOwnedEmailTemplates = (params: Record<string, any>) => {
  return http.get<EmailTemplate.ListInfo[]>('/api/emailtemplate/owned', params)
}

export const getSharedEmailTemplates = (params: Record<string, any>) => {
  return http.get<EmailTemplate.ListInfo[]>('/api/emailtemplate/shared', params)
}

export const getSystemEmailTemplates = (params: Record<string, any>) => {
  return http.get<EmailTemplate.ListInfo[]>('/api/emailtemplate/templates', params)
}

// 删除 Email Template
export const deleteEmailTemplate = (id: string) => {
  return http.post<boolean>(`/api/emailtemplate/deactivate/${encodeURIComponent(id)}`)
}

export const getEmailTemplateFilters = () => {
  return http.get<EmailTemplate.Filters>('/api/emailtemplate/filters')
}

export const getEmailTemplateById = (id: string) => {
  return http.get<EmailTemplate.Detail>(`/api/emailtemplate/${encodeURIComponent(id)}`, undefined, {
    preserveHtml: true
  })
}

export const testEmailTemplate = (id: string, data: { from_email_address: string; subject: string; content: string }) =>
  http.post<{ sent: boolean; reason: string | null }>(`/api/emailtemplate/${encodeURIComponent(id)}/test`, data)

export const createEmailTemplate = (data: EmailTemplate.SaveParam) => {
  return http.post<ResultCreate>('/api/emailtemplate/create', data)
}

export const updateEmailTemplate = (data: EmailTemplate.SaveParam) => {
  return http.post<ResultCreate>('/api/emailtemplate/update', data)
}

export const saveAsEmailTemplate = (data: EmailTemplate.SaveParam) => {
  return http.post<ResultCreate>('/api/emailtemplate/saveas', data)
}

export const createSystemEmailTemplate = (data: EmailTemplate.SaveParam) => {
  return http.post<ResultCreate>('/api/emailtemplate/templates/create', data)
}

export const updateSystemEmailTemplate = (data: EmailTemplate.SaveParam) => {
  return http.post<ResultCreate>('/api/emailtemplate/templates/update', data)
}

// 创建/修改 Email Template
export const saveEmailTemplate = (data: EmailTemplate.EmailInfo) => {
  return http.post<ResultCreate>('/api/emailTemplate/save', data)
}

// 获取 Email Template 的详情
export const getEmailTemplateDetail = (id: number) => {
  return http.get<EmailTemplate.DetailInfo>('/api/emailTemplate/getDetails', { id })
}

// 更新行状态为 inactive
export const changeRowStatusToInactive = (id: number, status: number) => {
  return http.post<boolean>(`/api/emailTemplate/changeStatus`, { id, status })
}

// 分享模版
export const shareEmailTemplate = (data: EmailTemplate.ShareParam) => {
  return http.post<boolean>('/api/emailTemplate/saveSharing', data)
}

// 根据job id获取email template列表数据
export const getEmailTemplateListByJob = (job_id: number | number[]) => {
  return http.get<EmailTemplate.EmailInfo[]>('/api/emailTemplate/listByJob', { job_id })
}
