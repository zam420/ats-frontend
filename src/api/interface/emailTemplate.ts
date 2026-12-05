declare namespace EmailTemplate {
  type TemplateType = 'APPLICATION_ACKNOWLEDGEMTN' | 'REJECTION' | 'ONLINE_EVALUATION_INVITE' | 'ONSITE_EVALUATION_INVITE' | 'USER_INVITATION' | 'PASSWORD_RESET' | 'CANDIDATE_ACCOUNT_ACTIVATION'
  type PlaceholderType = 'CANDIDATE_NAME' | 'USER_NAME' | 'JOB_POSITION_TITLE' | 'BRAND_NAME' | 'SENDER_NAME' | 'JOB_OWNER_NAME' | 'ONLINE_EVALUATION_LINK' | 'EVALUATION_TIME' | 'ONSITE_EVALUATION_LOCATION' | 'ACCOUNT_ACTIVATION_CODE' | 'INVITATION_LINK' | 'USER_INVITATION_VALIDATION_PERIOD' | 'PASSWORD_RESET_CODE' | 'PASSWORD_RESET_VALIDATION_PERIOD'
  interface PlaceholderOption {
    id: number
    code: PlaceholderType
    name: string
    description: string
  }
  interface ListInfo {
    id: string
    name: string
    subject?: string
    description?: string
    owner_id?: string
    owner_name?: string | null
    email_template_type?: TemplateType | null
    email_template_type_name?: string | null
    is_system_template?: boolean
    is_default_system_template?: boolean
    is_default_brand_template?: boolean
    is_public?: boolean
    is_shared_within_tenant?: boolean | null
  }
  interface Filters {
    users: { id: string; name: string; email: string }[]
    system_default_email: string
    smtp_accounts: string[]
    email_template_types: { id: number; code: TemplateType; name: string; description: string }[]
    email_template_placeholder_types: PlaceholderOption[]
  }
  interface Detail extends ListInfo {
    content: string
    from_email_address: string
    email_template_type: TemplateType | null
    shared_with_user_ids?: string[]
  }
  interface SaveParam {
    id?: string
    name: string
    description?: string
    subject: string
    content: string
    from_email_address: string
    email_template_type: TemplateType
    is_default_system_template?: boolean
    is_default_brand_template?: boolean
    is_public?: boolean
    shared_with_user_ids?: string[] | null
    owner_id?: string
  }
  interface EmailInfo {
    id: number
    name: string
    subject: string
    content: string
    recruitment_type: number[] | string
    recruitment_type_name: string
    work_location: number[] | string
    work_location_name: string
    status: number
    fields: any
    share_to_ids: number[]
  }

  interface ShareList {
    from_email: string
    from_id: number
    id: number
    template_id: number
    to_email: string
    to_id: number
  }

  interface DetailInfo {
    id: number
    name: string
    subject: string
    content: string
    recruitment_type?: number[]
    recruitment_type_name: string
    work_location?: number[]
    work_location_name: string
    create_time?: string
    create_by?: number
    create_by_name?: string
    last_modified_time?: string
    last_modified_by?: number
    last_modified_by_name?: string
    status: number
    fields?: any
    sharing_list?: ShareList[]
  }

  interface ShareParam {
    template_id: number
    share_to_ids: number[]
  }
}
export default EmailTemplate
