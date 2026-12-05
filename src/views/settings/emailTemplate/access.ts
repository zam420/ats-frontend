import type EmailTemplate from '@/api/interface/emailTemplate'
import { UserPermissionEnum } from '@/enums/userPermission'

export const canEditEmailTemplate = (
  template: EmailTemplate.ListInfo,
  userId: string | undefined,
  permissions: readonly string[]
): boolean => {
  const isRestricted = template.email_template_type === 'USER_INVITATION'
    || template.email_template_type === 'PASSWORD_RESET'
    || template.email_template_type === 'CANDIDATE_ACCOUNT_ACTIVATION'
  if (isRestricted && !permissions.includes(UserPermissionEnum.ETA)) return false
  if (template.is_system_template) return permissions.includes(UserPermissionEnum.ETSA)
  return permissions.includes(UserPermissionEnum.ETE)
    && (!!userId && template.owner_id === userId || permissions.includes(UserPermissionEnum.ETA))
}

export const canSaveAsEmailTemplate = (isSystemTemplate: boolean, permissions: readonly string[]): boolean =>
  !isSystemTemplate || permissions.includes(UserPermissionEnum.ETSA)
