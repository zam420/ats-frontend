<template>
  <EspMain :title="isReadOnly ? $t('emailTemplate.emailTemplateDetail') : title">
    <template #right>
      <ElButton :disabled="testing" @click="goBack">{{ $t(isReadOnly ? 'button.back' : 'button.cancel') }}</ElButton>
      <ElButton v-if="accessReady && isEdit && !isReadOnly" :loading="testing" class="btn-light" @click="testTemplate">{{
        $t('tenantManagement.smtpTest')
      }}</ElButton>
      <ElButton v-if="accessReady && isEdit && canSaveAsEmailTemplate(isSystemTemplate, globalStore.permissions)" :disabled="testing" @click="saveAs" class="btn-light">{{
        $t('interviewProcess.saveAs')
      }}</ElButton>
      <ElButton v-if="accessReady && !isReadOnly" :disabled="testing" @click="save" class="btn-primary-gradient">{{
        $t('button.save')
      }}</ElButton>
    </template>
    <div :class="{ 'read-only': isReadOnly }">
      <EspForm ref="templateRef" :model-value="headerFields" :is-watch="true" :disabled="isReadOnly" />
      <el-row
        v-if="!isSystemTemplate && accessReady && !isReadOnly"
        :gutter="20"
        class="share-section"
      >
        <el-col :span="6" class="share-controls">
          <div class="share-label">{{ $t('interviewProcess.shareWith') }}</div>
          <el-radio-group v-model="state.shareMode" @change="onShareModeChange">
            <el-tooltip :content="$t('interviewProcess.shareNoneHint')" placement="top">
              <el-radio label="none">{{ $t('interviewProcess.shareNone') }}</el-radio>
            </el-tooltip>
            <el-tooltip :content="$t('interviewProcess.shareEveryoneHint')" placement="top">
              <el-radio label="everyone">{{ $t('interviewProcess.shareEveryone') }}</el-radio>
            </el-tooltip>
            <el-tooltip :content="$t('interviewProcess.shareUsersHint')" placement="top">
              <el-radio label="users">{{ $t('interviewProcess.shareUsers') }}</el-radio>
            </el-tooltip>
          </el-radio-group>
        </el-col>
        <el-col :span="ownerVisible ? 12 : 18">
          <el-select
            v-model="state.shareUserIds"
            class="share-users interviewer-select"
            popper-class="share-users-popper"
            :disabled="state.shareMode !== 'users'"
            multiple
            collapse-tags
            :max-collapse-tags="2"
            collapse-tags-tooltip
            filterable
            clearable
            :placeholder="$t('interviewProcess.shareUsersPlaceholder')"
          >
            <el-option
              v-for="option in shareUserOptions"
              :key="option.value"
              :label="`${option.label} (${option.subLabel})`"
              :value="option.value"
              :class="option.subLabel ? 'form-select-li' : ''"
            >
              <el-checkbox
                :value="state.shareUserIds.includes(option.value)"
                style="pointer-events: none"
              >
                <span class="title">{{ option.label }}</span>
                <span>{{ option.subLabel }}</span></el-checkbox
              >
            </el-option>
          </el-select>
        </el-col>
      </el-row>
      <el-row :gutter="20" class="email-fields">
        <el-col :span="isSystemTemplate || showBrandDefault ? 16 : 24">
          <EspForm ref="emailFieldsRef" :model-value="emailFields" :disabled="isReadOnly" />
        </el-col>
        <el-col v-if="isSystemTemplate || showBrandDefault" :span="8" class="default-template-column">
          <el-form label-position="left" class="default-template-form">
            <el-form-item :label="$t('emailTemplate.defaultForType')">
              <el-checkbox v-if="isSystemTemplate" v-model="isDefaultSystemTemplate" :disabled="isReadOnly" />
              <el-checkbox v-else v-model="isDefaultBrandTemplate" />
            </el-form-item>
          </el-form>
        </el-col>
      </el-row>
      <EspForm ref="subjectRef" :model-value="subjectFields" :disabled="isReadOnly" />
      <EspQuillEditor
        v-if="accessReady"
        ref="quillEditorRef"
        :class="{ error: state.isError }"
        v-model:content="state.content"
        :select-options="state.selectOptions"
        :read-only="isReadOnly"
        :match-editable-layout="true"
        :label="$t('emailTemplate.emailBody')"
        :required="true"
        :hide-insert-field="true"
        :hide-code-block="true"
      >
        <template #label-extra>
          <div v-if="accessReady && !isReadOnly" class="placeholder-controls">
            <span>{{ $t('emailTemplate.insertPlaceholder') }}:</span>
            <button
              v-for="placeholder in availablePlaceholders"
              :key="placeholder.code"
              type="button"
              class="placeholder-button"
              @mousedown.prevent
              @click="quillEditorRef?.insertText(`{{${placeholder.code}}}`)"
            >{{ placeholder.name }}</button>
          </div>
        </template>
      </EspQuillEditor>
    </div>
  </EspMain>
</template>
<script setup lang="ts" name="EmailTemplateForm">
import { cloneDeep } from 'lodash-es'
import createDOMPurify from 'dompurify'
import { EMAIL_FORM } from '../data'
import { getObjectByForms } from '@/utils'
import { useLocale } from '@/hooks/useLocale'
import { ROUTER_SETTINGS_EMAIL_TEMPLATE } from '@/router/routerName'
import { EmailTemplateParamEnum } from '@/enums/emailTemplateParamEnum'
import EmailTemplate from '@/api/interface/emailTemplate'
import {
  getEmailTemplateById,
  getEmailTemplateFilters,
  testEmailTemplate,
  createEmailTemplate,
  updateEmailTemplate,
  saveAsEmailTemplate,
  updateSystemEmailTemplate,
  createSystemEmailTemplate
} from '@/api/modules/emailTemplate'
import { useGlobalStore } from '@/store/modules/global'
import { UserPermissionEnum } from '@/enums/userPermission'
import { canEditEmailTemplate, canSaveAsEmailTemplate } from '../access'

interface ParamsProps {
  title: string
  id?: string
  isEdit: boolean
  isTemplate?: boolean
  readOnly?: boolean
}

interface ReactiveParams {
  baseForm: Form.FormItem[]
  isError: boolean
  selectOptions: any
  content: string
  users: Form.FormSelect[]
  shareMode: 'none' | 'everyone' | 'users'
  shareUserIds: (string | number)[]
  placeholders: EmailTemplate.PlaceholderOption[]
}
const router = useRouter()
const { $t } = useLocale()
const globalStore = useGlobalStore()
const purifier = createDOMPurify(window)

const templateRef = ref()
const emailFieldsRef = ref()
const subjectRef = ref()
const quillEditorRef = ref()
const testing = ref(false)

const props = withDefaults(defineProps<ParamsProps>(), {
  isEdit: false,
  isTemplate: false,
  readOnly: false
})
const state = reactive<ReactiveParams>({
  baseForm: cloneDeep(EMAIL_FORM).map(item => {
    // Only users with the eta permission can choose the owner; system templates have no owner
    if (item.prop === 'owner_id') {
      item.isHide = props.isTemplate || !globalStore.permissions.includes(UserPermissionEnum.ETA)
    }
    return item
  }),
  isError: false,
  selectOptions: EmailTemplateParamEnum,
  content: '',
  users: [],
  shareMode: 'none',
  shareUserIds: [],
  placeholders: []
})
const headerFields = computed(() => state.baseForm.filter(item =>
  ['name', 'description', 'owner_id'].includes(item.prop)
))
const emailFields = computed(() => state.baseForm.filter(item =>
  ['from_email_address', 'email_template_type'].includes(item.prop)
))
const subjectFields = computed(() => state.baseForm.filter(item => item.prop === 'subject'))
const restrictedPlaceholders: Partial<Record<EmailTemplate.TemplateType, EmailTemplate.PlaceholderType[]>> = {
  USER_INVITATION: ['USER_NAME', 'BRAND_NAME', 'INVITATION_LINK', 'USER_INVITATION_VALIDATION_PERIOD'],
  PASSWORD_RESET: ['USER_NAME', 'BRAND_NAME', 'PASSWORD_RESET_CODE', 'PASSWORD_RESET_VALIDATION_PERIOD'],
  CANDIDATE_ACCOUNT_ACTIVATION: ['BRAND_NAME', 'ACCOUNT_ACTIVATION_CODE']
}
const availablePlaceholders = computed(() => {
  const type: EmailTemplate.TemplateType | undefined = state.baseForm.find(item => item.prop === 'email_template_type')?.value
  const specific = type ? restrictedPlaceholders[type] : undefined
  if (specific) return state.placeholders.filter(placeholder => specific.includes(placeholder.code))
  const isEvaluation = type === 'ONLINE_EVALUATION_INVITE' || type === 'ONSITE_EVALUATION_INVITE'
  const allowed: EmailTemplate.PlaceholderType[] = [
    'CANDIDATE_NAME', 'JOB_POSITION_TITLE', 'BRAND_NAME', 'SENDER_NAME', 'JOB_OWNER_NAME',
    ...(isEvaluation ? ['ONLINE_EVALUATION_LINK', 'EVALUATION_TIME', 'ONSITE_EVALUATION_LOCATION'] as EmailTemplate.PlaceholderType[] : [])
  ]
  return state.placeholders.filter(placeholder => allowed.includes(placeholder.code))
})

const isSystemTemplate = ref(props.isTemplate)
const isDefaultSystemTemplate = ref(false)
const isDefaultBrandTemplate = ref(false)
const templateDetail = ref<EmailTemplate.Detail | null>(null)
const detailLoaded = ref(false)
const filtersLoaded = ref(false)
const accessReady = computed(() => filtersLoaded.value && (!props.isEdit || detailLoaded.value))

const isReadOnly = computed(() => {
  if (props.readOnly) return true
  return props.isEdit && (!templateDetail.value ||
    !canEditEmailTemplate(templateDetail.value, globalStore.userInfo?.id, globalStore.permissions))
})
const selectedType = computed<EmailTemplate.TemplateType | undefined>(() =>
  state.baseForm.find(item => item.prop === 'email_template_type')?.value
)
const showBrandDefault = computed(() => props.isEdit && !isSystemTemplate.value && !isReadOnly.value &&
  globalStore.permissions.includes(UserPermissionEnum.ETA) &&
  !!selectedType.value && !!restrictedPlaceholders[selectedType.value])
watch(selectedType, type => {
  if (!type || !restrictedPlaceholders[type]) isDefaultBrandTemplate.value = false
})

const ownerVisible = computed(() => !state.baseForm.find(item => item.prop === 'owner_id')?.isHide)
watch(
  ownerVisible,
  visible => {
    const desc = state.baseForm.find(item => item.prop === 'description')
    if (desc) desc.col = visible ? 12 : 18
  },
  { immediate: true }
)

// The current owner already has access, so they are not offered as a share target
const shareUserOptions = computed(() => {
  const ownerId = state.baseForm.find(item => item.prop === 'owner_id')?.value
  return state.users.filter(user => user.value !== ownerId)
})

const onShareModeChange = () => {
  state.shareUserIds = []
}

const setFormValue = (prop: string, value: unknown) => {
  const item = state.baseForm.find(i => i.prop === prop)
  if (item) item.value = value
  const form = headerFields.value.some(field => field.prop === prop)
    ? templateRef : prop === 'subject' ? subjectRef : emailFieldsRef
  form.value?.changeFormModel({ prop, value }, true)
}

// Validates the form and builds the request payload; returns null when invalid
const buildPayload = async (): Promise<EmailTemplate.SaveParam | null> => {
  const isBasicPass = templateRef.value?.validateFrom && (await templateRef.value.validateFrom())
  const isEmailPass = emailFieldsRef.value?.validateFrom && (await emailFieldsRef.value.validateFrom())
  const isSubjectPass = subjectRef.value?.validateFrom && (await subjectRef.value.validateFrom())
  const isBodyPass = quillEditorRef.value?.validate()
  if (!isBasicPass || !isEmailPass || !isSubjectPass || !isBodyPass) return null
  if (!isSystemTemplate.value && state.shareMode === 'users' && state.shareUserIds.length === 0) {
    ElMessage.error($t('interviewProcess.shareUsersRequired'))
    return null
  }
  const formData = { ...getObjectByForms(state.baseForm) } as EmailTemplate.SaveParam
  formData.content = quillEditorRef.value.getContent()
  if (!isSystemTemplate.value) {
    formData.is_public = state.shareMode === 'everyone'
    formData.shared_with_user_ids =
      state.shareMode === 'users' ? state.shareUserIds.map(String) : null
    // the owner field may be hidden (no eta permission), so read it from the form item
    const ownerValue = state.baseForm.find(item => item.prop === 'owner_id')?.value
    if (ownerValue) formData.owner_id = ownerValue
    if (props.isEdit && !isReadOnly.value && globalStore.permissions.includes(UserPermissionEnum.ETA)) {
      formData.is_default_brand_template = showBrandDefault.value && isDefaultBrandTemplate.value
    }
  } else {
    delete formData.owner_id
    formData.is_default_system_template = isDefaultSystemTemplate.value
  }
  return formData
}

const submit = (
  request: (data: EmailTemplate.SaveParam) => Promise<any>,
  formData: EmailTemplate.SaveParam
) => {
  request(formData).then(res => {
    if (res?.success) {
      ElMessage.success({ message: $t('message.saveSuc') })
      goBack()
      return
    }
    ElMessage.error({ message: res?.message })
  })
}

const save = async () => {
  const formData = await buildPayload()
  if (!formData) return
  if (props.isEdit) {
    formData.id = props.id
    submit(isSystemTemplate.value ? updateSystemEmailTemplate : updateEmailTemplate, formData)
  } else {
    submit(props.isTemplate ? createSystemEmailTemplate : createEmailTemplate, formData)
  }
}

const testTemplate = async () => {
  const from = state.baseForm.find(item => item.prop === 'from_email_address')?.value
  const subject = state.baseForm.find(item => item.prop === 'subject')?.value
  const subjectValid = await subjectRef.value?.validateFrom()
  const bodyValid = quillEditorRef.value?.validate()
  if (typeof from !== 'string' || !from.trim()) {
    ElMessage.error($t('form.required'))
    return
  }
  if (!subjectValid || !bodyValid || typeof subject !== 'string' || !props.id) return
  const content = quillEditorRef.value.getContent()
  try {
    await ElMessageBox.confirm(
      $t('emailTemplate.testConfirm', { email: globalStore.email }),
      $t('tenantManagement.smtpTest'),
      { confirmButtonText: $t('button.confirm'), cancelButtonText: $t('button.cancel') }
    )
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') {
      console.error('Failed to open test email confirmation', error)
      ElMessage.error($t('tenantManagement.smtpTestRequestFailure'))
    }
    return
  }
  testing.value = true
  let message: string
  try {
    const response = await testEmailTemplate(props.id, { from_email_address: from, subject, content })
    if (!response?.success || !response.result) throw new Error('Invalid test email response')
    const reasons: Record<string, string> = {
      authentication: 'tenantManagement.smtpTestAuthFailure',
      host: 'tenantManagement.smtpTestHostFailure',
      timeout: 'tenantManagement.smtpTestTimeout',
      tls: 'tenantManagement.smtpTestTlsFailure',
      connection: 'tenantManagement.smtpTestConnectionFailure',
      rejected: 'tenantManagement.smtpTestRejected'
    }
    message = response.result.sent ? $t('tenantManagement.smtpTestSuccess')
      : $t(reasons[response.result.reason ?? ''] || 'tenantManagement.smtpTestDeliveryFailure')
  } catch {
    console.error('Email template test request failed')
    message = $t('tenantManagement.smtpTestRequestFailure')
  } finally {
    testing.value = false
  }
  await ElMessageBox.alert(message, $t('tenantManagement.smtpTest'), { confirmButtonText: $t('button.confirm') })
    .catch(error => {
      if (error !== 'cancel' && error !== 'close') console.error('Failed to show test email result', error)
    })
}

// Save the current content as a new template under a name entered in a dialog
const saveAs = async () => {
  const formData = await buildPayload()
  if (!formData) return
  try {
    const { value } = await ElMessageBox.prompt(
      $t('emailTemplate.saveAsName'),
      $t('interviewProcess.saveAs'),
      {
        confirmButtonText: $t('button.confirm'),
        cancelButtonText: $t('button.cancel'),
        inputValue: '',
        inputPlaceholder: $t('emailTemplate.templateName'),
        inputValidator: (val: string) => (val ?? '').trim().length > 0 || $t('form.required'),
        inputErrorMessage: $t('form.required')
      }
    )
    formData.name = value.trim()
    delete formData.id
    delete formData.is_default_system_template
    delete formData.is_default_brand_template
    if (isReadOnly.value) delete formData.owner_id
    submit(saveAsEmailTemplate, formData)
  } catch {
    // dialog cancelled
  }
}

const goBack = () => {
  if (router?.options?.history?.state?.back) {
    router.go(-1)
    return
  }
  router.replace({ path: `/${ROUTER_SETTINGS_EMAIL_TEMPLATE}` })
}

const initData = async () => {
  const res = await getEmailTemplateById(props.id as string)
  if (!res.success || !res.result) {
    throw new Error(res.message || 'Email template detail is missing')
  }
  const result = res.result
  isSystemTemplate.value = !!result.is_system_template
  isDefaultSystemTemplate.value = !!result.is_default_system_template
  isDefaultBrandTemplate.value = !!result.is_default_brand_template
  templateDetail.value = result
  detailLoaded.value = true
  const typeItem = state.baseForm.find(item => item.prop === 'email_template_type')
  if (typeItem && result.email_template_type && !typeItem.options?.some(option => option.value === result.email_template_type)) {
    typeItem.options = [...(typeItem.options ?? []), {
      label: result.email_template_type_name || result.email_template_type,
      value: result.email_template_type
    }]
  }
  if (isSystemTemplate.value) {
    const ownerItem = state.baseForm.find(item => item.prop === 'owner_id')
    if (ownerItem) ownerItem.isHide = true
  }
  state.baseForm.forEach((item: Form.FormItem) => {
    const prop = item.prop as keyof EmailTemplate.Detail
    setFormValue(item.prop as string, result?.[prop])
  })
  state.content = purifier.sanitize(result.content ?? '', { USE_PROFILES: { html: true } })
  const sharedIds = result.shared_with_user_ids ?? []
  state.shareUserIds = result.is_public ? [] : sharedIds
  state.shareMode = result.is_public ? 'everyone' : sharedIds.length ? 'users' : 'none'
}

onMounted(async () => {
  try {
    const res = await getEmailTemplateFilters()
    const filters = res?.result
    if (!res?.success || !Array.isArray(filters?.users) ||
      !Array.isArray(filters.email_template_types) || !Array.isArray(filters.email_template_placeholder_types)) {
      throw new Error('Email template filters are missing')
    }
    state.placeholders = filters.email_template_placeholder_types
    const typeItem = state.baseForm.find(item => item.prop === 'email_template_type')
    if (typeItem) typeItem.options = filters.email_template_types.map(type => ({
      label: type.name,
      value: type.code
    }))
    const users: Form.FormSelect[] = filters.users.map(user => ({
      label: user.name,
      value: user.id,
      subLabel: user.email
    }))
    state.users = users
    const fromOptions: Form.FormSelect[] = []
    const systemEmail = filters.system_default_email
    if (systemEmail) {
      fromOptions.push({
        label: `${systemEmail} (${$t('emailTemplate.systemDefault')})`,
        value: systemEmail
      })
    }
    ;(filters.smtp_accounts ?? [])
      .filter(account => account.toLowerCase() !== (systemEmail ?? '').toLowerCase())
      .forEach(account => fromOptions.push({ label: account, value: account }))
    const fromItem = state.baseForm.find(item => item.prop === 'from_email_address')
    if (fromItem) fromItem.options = fromOptions
    const ownerItem = state.baseForm.find(item => item.prop === 'owner_id')
    if (ownerItem) ownerItem.options = [...users]
    filtersLoaded.value = true
    if (!props.isEdit) {
      if (systemEmail) setFormValue('from_email_address', systemEmail)
      if (!props.isTemplate) {
        const email = (globalStore.userInfo?.email ?? globalStore.email ?? '').toLowerCase()
        const self = filters.users.find(user => user.email?.toLowerCase() === email)
        if (self) setFormValue('owner_id', self.id)
      }
    } else {
      await nextTick()
      if (!props.id) throw new Error('Email template ID is missing')
      await initData()
    }
  } catch (error) {
    console.error('Failed to load email template', error)
    ElMessage.error($t('emailTemplate.loadError'))
  }
})
</script>
<style lang="less" scoped>
@import '../../evaluationPlan/index.less';
.share-section {
  margin-bottom: 1rem;
}
.email-fields :deep(.esp-form-wrap .el-form) {
  margin-top: 0;
}
.default-template-column {
  display: flex;
  align-items: flex-end;
  margin-bottom: 3px;
}
.default-template-form :deep(.el-form-item) {
  margin-bottom: 0;
}
.placeholder-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 0.7rem;
  margin-left: 2rem;
}
.placeholder-button {
  border: 1px solid var(--el-color-primary-light-8);
  border-radius: 999px;
  padding: 0.2rem 0.75rem;
  background: var(--el-color-primary-light-10);
  color: var(--el-color-primary);
  cursor: pointer;
  font-size:12px;
}
.placeholder-button:hover,
.placeholder-button:focus-visible {
  background: var(--el-color-primary-light-8);
}
.btn-light {
  color: var(--el-color-primary);
}
@import '@/styles/interviewer-select.less';
</style>
