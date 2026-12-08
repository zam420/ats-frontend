import type EmailTemplate from '@/api/interface/emailTemplate'
import type JobPosition from '@/api/interface/jobPosition'

export type AutomatedEmailKey = keyof JobPosition.AutomatedEmails
export type AutomatedEmailEnabled = Record<AutomatedEmailKey, boolean>

export const automatedEmailRows = [
  [{ key: 'application_acknowledgement_template', type: 'APPLICATION_ACKNOWLEDGEMTN', label: 'jobPosition.applicationAcknowledgementEmails' }],
  [
    { key: 'rejection_template', type: 'REJECTION', label: 'jobPosition.rejectionEmails' },
    { key: 'future_hire_rejection_template', type: 'REJECTION', label: 'jobPosition.futureHireRejectionEmails' }
  ],
  [
    { key: 'online_evaluation_invite_template', type: 'ONLINE_EVALUATION_INVITE', label: 'jobPosition.onlineEvaluationInviteEmails' },
    { key: 'onsite_evaluation_invite_template', type: 'ONSITE_EVALUATION_INVITE', label: 'jobPosition.onsiteEvaluationInviteEmails' }
  ]
] as const

export const emailTemplatesFor = (templates: EmailTemplate.ListInfo[], type: EmailTemplate.TemplateType) =>
  templates.filter(template => template.email_template_type === type)

export const automatedEmailPayload = (
  templates: JobPosition.AutomatedEmails, enabled: AutomatedEmailEnabled
): JobPosition.AutomatedEmails | null => {
  if ((enabled.application_acknowledgement_template && !templates.application_acknowledgement_template) ||
      (enabled.rejection_template && !templates.rejection_template) ||
      (enabled.future_hire_rejection_template && !templates.future_hire_rejection_template) ||
      (enabled.online_evaluation_invite_template && !templates.online_evaluation_invite_template) ||
      (enabled.onsite_evaluation_invite_template && !templates.onsite_evaluation_invite_template)) return null
  return {
    application_acknowledgement_template: enabled.application_acknowledgement_template ? templates.application_acknowledgement_template : null,
    rejection_template: enabled.rejection_template ? templates.rejection_template : null,
    future_hire_rejection_template: enabled.future_hire_rejection_template ? templates.future_hire_rejection_template : null,
    online_evaluation_invite_template: enabled.online_evaluation_invite_template ? templates.online_evaluation_invite_template : null,
    onsite_evaluation_invite_template: enabled.onsite_evaluation_invite_template ? templates.onsite_evaluation_invite_template : null
  }
}
