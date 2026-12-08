<template>
  <EspMain :title="title">
    <template #left v-if="!isEmpty(state.status as string)">
      <EspStatus :type="statusType">{{ statusText }}</EspStatus>
    </template>
    <template #right>
      <ElButton :disabled="!jobReady || saving" @click="preview">{{ $t('jobPosition.previewButton') }}</ElButton>
      <ElButton v-if="isPublished && publicPath" :disabled="saving" @click="copyUrl">{{ $t('jobPosition.copyPublicUrl') }}</ElButton>
      <ElButton v-if="!readOnly && isEdit && (state.status === 'DRAFT' || state.status === JobStatusEnum.Draft)" :disabled="!jobReady || templateLoading || saving" @click="confirmStatusChange('publish')">{{ $t('jobPosition.publishJob') }}</ElButton>
      <ElButton v-if="!readOnly && isEdit && (state.status === 'OPEN' || state.status === JobStatusEnum.Published)" :disabled="!jobReady || templateLoading || saving" @click="confirmStatusChange('close')">{{ $t('jobPosition.closeJob') }}</ElButton>
      <ElButton :disabled="saving" @click="goBack">{{ $t(readOnly ? 'button.back' : 'button.cancel') }}</ElButton>
      <EspButton v-if="!readOnly && isEdit" :permission="UserPermissionEnum.JPC" :is-gradient="false" :disabled="!jobReady || templateLoading || saving" @click="save('saveAs')" class="btn-light">{{ $t('interviewProcess.saveAs') }}</EspButton>
      <ElButton v-if="!readOnly" :disabled="!jobReady || templateLoading || saving" @click="save()" class="btn-primary-gradient">{{ $t('button.save') }}</ElButton>
    </template>
    <el-tabs v-model="activeTab" class="job-tabs">
      <el-tab-pane :label="$t('jobPosition.jobDescription')" name="description">
        <p class="tab-subtitle">{{ $t('jobPosition.descriptionTabSubtitle') }}</p>
        <EspForm
          ref="espBasicRef"
          class="basic-information-form"
          :title="$t('jobPosition.basicInformation')"
          :changeForm="changeForm"
          :disabled="readOnly"
          v-model="state.baseForm"
        />
        <EspForm :title="$t('jobPosition.jobDetail')" :model-value="[]">
          <template #info>
            <el-row :gutter="20">
              <el-col :span="24">
                <EspQuillEditor
                  ref="jobDescRef"
                  v-model:content="state.jobDesc"
                  :label="$t('jobPosition.jobDescription')"
                  :select-options="[]"
                  :hide-insert-field="true"
                  :full-toolbar="true"
                  :read-only="readOnly"
                  :match-editable-layout="true"
                />
              </el-col>
            </el-row>
          </template>
        </EspForm>
      </el-tab-pane>
      <el-tab-pane :label="$t('jobPosition.screeningQuestions')" name="questions">
        <p class="tab-subtitle">{{ $t('jobPosition.questionsTabSubtitle') }}</p>
        <ElButton v-if="!readOnly" @click="openTemplateDialog('questions')">{{ $t('jobPosition.loadFromTemplates') }}</ElButton>
        <ScreeningFormPage v-if="jobReady && screeningQuestionTypes !== null" :key="questionEditorKey" ref="screeningFormRef" embedded
          :initial-questions="screeningQuestions" :question-types="screeningQuestionTypes" :read-only="readOnly" />
      </el-tab-pane>
      <el-tab-pane :label="$t('jobPosition.configuration')" name="configuration">
        <p class="tab-subtitle">{{ $t('jobPosition.configurationTabSubtitle') }}</p>
        <EspForm
          ref="espInternalDetailsRef"
          :title="$t('jobPosition.internalDetails')"
          v-model="state.internalDetailsForm"
          :form-rules="internalDetailsRules"
          :disabled="readOnly"
        />
        <EspForm
          ref="espHiringTeamRef"
          :title="$t('jobPosition.hiringTeam')"
          v-model="state.hiringTeamForm"
          :disabled="readOnly"
          class="interviewer-select"
          @mouseover="showFullTagText"
        />
        <EspForm :title="$t('jobPosition.automatedEmails')" :model-value="[]" :disabled="readOnly">
          <template #info>
            <div v-for="row in automatedEmailRows" :key="row[0].key" class="automated-email-row">
              <div v-for="item in row" :key="item.key" class="automated-email-field">
                <el-checkbox v-model="automatedEmailEnabled[item.key]" :disabled="readOnly">
                  {{ $t(item.label) }}
                </el-checkbox>
                <el-select v-model="automatedEmails[item.key]"
                  :disabled="readOnly || !automatedEmailEnabled[item.key]"
                  :aria-label="$t(item.label)"
                  :aria-required="automatedEmailEnabled[item.key]" filterable>
                  <el-option v-for="template in emailTemplatesFor(emailTemplates, item.type)" :key="template.id" :label="template.name" :value="template.id" />
                </el-select>
              </div>
            </div>
          </template>
        </EspForm>
      </el-tab-pane>
      <el-tab-pane :label="$t('jobPosition.recruitmentPipeline')" name="pipeline">
        <p v-if="!readOnly" class="tab-subtitle">{{ $t('jobPosition.pipelineTabSubtitle') }}</p>
        <ElButton v-if="!readOnly" @click="openTemplateDialog('pipeline')">{{ $t('jobPosition.loadFromTemplates') }}</ElButton>
        <RecruitmentPipelineForm
          v-if="jobReady"
          :key="pipelineEditorKey"
          ref="pipelineEditorRef"
          :title="''"
          :is-edit="true"
          :read-only="readOnly"
          :stages-only="true"
          :initial-rounds="recruitmentRounds"
          :hide-preview-errors="readOnly"
          :round-types="recruitmentPipelineRoundTypes"
          @default-rounds="recordDefaultPipelineRounds"
        />
      </el-tab-pane>
      <el-tab-pane :label="$t('jobPosition.interviewProcessTemplate')" name="evaluation">
        <p v-if="!readOnly" class="tab-subtitle">{{ $t('jobPosition.evaluationTabSubtitle') }}</p>
        <ElButton v-if="!readOnly" @click="openTemplateDialog('evaluation')">{{ $t('jobPosition.loadFromTemplates') }}</ElButton>
        <EvaluationForm
          v-if="jobReady"
          :key="evaluationEditorKey"
          ref="evaluationEditorRef"
          :title="''"
          :is-edit="true"
          :rounds-only="true"
          :initial-rounds="evaluationRounds"
          :read-only="readOnly"
          :hide-preview-errors="readOnly"
          :round-types="evaluationPlanRoundTypes"
          :interviewers="interviewers"
          :interviewers-error="interviewersError"
        />
      </el-tab-pane>
    </el-tabs>
    <el-dialog v-model="templateDialogOpen" :title="$t('jobPosition.loadFromTemplates')" width="500px"
      :show-close="!templateLoading" :close-on-click-modal="!templateLoading" :close-on-press-escape="!templateLoading">
      <el-alert v-if="templateHasChanges" :title="$t('jobPosition.templateUnsavedWarning')" type="warning" :closable="false" show-icon />
      <el-select v-model="templateSelection" filterable :disabled="templateLoading" :loading="templateLoading" class="template-select" @change="loadTemplate">
        <el-option v-for="option in templateOptions" :key="option.value" :label="option.label" :value="option.value" />
      </el-select>
      <template #footer>
        <ElButton :disabled="templateLoading" @click="templateDialogOpen = false">{{ $t('button.cancel') }}</ElButton>
      </template>
    </el-dialog>
  </EspMain>
</template>
<script setup lang="ts" name="JobPositionForm">
import { cloneDeep } from 'lodash-es'
import type { FormRules } from 'element-plus'
import {
  JOB_POSITION_BASIC_FORM,
  JOB_POSITION_INTERNAL_DETAILS_FORM,
  JOB_POSITION_HIRING_TEAM_FORM
} from '../data'
import { getObjectByForms, isEmpty } from '@/utils'
import {
  createJobPosition,
  saveAsJobPosition,
  editJobPosition,
  publishJobPosition,
  closeJobPosition,
  getJobFieldsData,
  getJobPositionDetail
} from '@/api/modules/jobPosition'
import JobPosition from '@/api/interface/jobPosition'
import { buildJobDepartmentOptions } from '../jobDepartmentOptions'
import { isRemoteOnlyOnsite } from '../jobLocationValidation'
import { automatedEmailPayload, automatedEmailRows, emailTemplatesFor, type AutomatedEmailEnabled } from '../automatedEmails'
import InterviewProcess from '@/api/interface/evaluationPlan'
import RecruitmentPipeline from '@/api/interface/recruitmentPipeline'
import { WorkLocation, WorkLocationEnum } from '@/enums/workLocationEnum'
import { JobStatusEnum, JobStatus } from '@/enums/jobStatusEnum'
import { copyJobPublicUrl, isOpenStatus } from '../copyPublicUrl'
import { UserPermissionEnum } from '@/enums/userPermission'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { OPEN_DIALOG } from '@/config'
import { showFullScreenLoading, tryHideFullScreenLoading } from '@/config/serviceLoading'
import mittBus from '@/utils/mittBus'
import { ROUTER_JOB_POSITION, ROUTER_JOB_POSITION_CREATE_PREVIEW, ROUTER_JOB_POSITION_EDIT_PREVIEW, ROUTER_JOB_POSITION_LIST_PREVIEW } from '@/router/routerName'
import { brandHref } from '@/router/brandRoutes'
import { isArray } from '@/utils/is'
import { FormItemTypeEnum } from '@/enums/formItemTypeEnum'
import { jobRichTextToHtml } from '../jobRichText'
import RecruitmentPipelineForm from '@/views/settings/recruitmentPipeline/components/RecruitmentPipelineForm.vue'
import EvaluationForm from '@/views/settings/evaluationPlan/components/EvaluationForm.vue'
import ScreeningFormPage from '@/views/settings/screeningQuestionsForm/ScreeningFormPage.vue'
import { getScreeningForm } from '@/api/modules/screeningQuestionsForm'
import { getRecruitmentPipelineDetail } from '@/api/modules/recruitmentPipeline'
import { getInterviewProcessDetail } from '@/api/modules/evaluationPlan'
import type { ScreeningFormListItem, ScreeningQuestion, ScreeningQuestionType } from '@/api/interface/screeningQuestionsForm'
import type EmailTemplate from '@/api/interface/emailTemplate'
import { newPreviewStorageKey, type PreviewQuestion, type ScreeningDisplayMode } from '../jobPreview'

interface ParamsProps {
  title: string // 标题
  id?: string // 数据ID
  isEdit: boolean // 是否编辑
  readOnly?: boolean
}
interface ReactiveParams {
  status?: string | number // 状态
  baseForm: Form.FormItem[]
  jobDesc: string
  internalDetailsForm: Form.FormItem[]
  hiringTeamForm: Form.FormItem[]
}

const props = withDefaults(defineProps<ParamsProps>(), {
  isEdit: false
})

const router = useRouter()
const route = useRoute()
const { $t } = useLocale()

const activeTab = usePersistentTab('description', () => ['description', 'questions', 'configuration', 'pipeline', 'evaluation'])
const jobReady = ref(!props.isEdit)
const saving = ref(false)
const screeningForms = ref<ScreeningFormListItem[]>([])
const screeningQuestionTypes = ref<ScreeningQuestionType[] | null>(null)
const screeningDisplayMode = computed<ScreeningDisplayMode>(() =>
  state.internalDetailsForm.find(item => item.prop === 'application_questions_display_mode')?.value === 0 ? 'description' : 'tab')
const displayModeOptions = ref<{ id: number; name: string }[]>([])
const emailTemplates = ref<EmailTemplate.ListInfo[]>([])
const automatedEmails = reactive<JobPosition.AutomatedEmails>({
  application_acknowledgement_template: null, rejection_template: null, future_hire_rejection_template: null,
  online_evaluation_invite_template: null, onsite_evaluation_invite_template: null
})
const automatedEmailEnabled = reactive<AutomatedEmailEnabled>({
  application_acknowledgement_template: false, rejection_template: false, future_hire_rejection_template: false,
  online_evaluation_invite_template: false, onsite_evaluation_invite_template: false
})
const screeningFormRef = ref<InstanceType<typeof ScreeningFormPage>>()
const pipelineEditorRef = ref<InstanceType<typeof RecruitmentPipelineForm>>()
const evaluationEditorRef = ref<InstanceType<typeof EvaluationForm>>()
const screeningQuestions = ref<ScreeningQuestion[]>([])
const recruitmentRounds = ref<RecruitmentPipeline.RoundParam[]>([])
const evaluationRounds = ref<InterviewProcess.RoundParam[]>([])
const questionEditorKey = ref(0)
const pipelineEditorKey = ref(0)
const evaluationEditorKey = ref(0)
const templateDialogOpen = ref(false)
const templateLoading = ref(false)
const templateSelection = ref<string | number>('')
const templateKind = ref<'questions' | 'pipeline' | 'evaluation'>('questions')
const pipelineOptions = ref<Form.FormSelect[]>([])
const evaluationOptions = ref<Form.FormSelect[]>([])
const savedTabData = reactive({ questions: '[]', pipeline: '[]', evaluation: '[]' })
const templateHasChanges = ref(false)
const evaluationPlanRoundTypes = ref<InterviewProcess.RoundType[]>([])
const interviewers = ref<JobPosition.JobFieldsData['interviewers'] | null>(null)
const interviewersError = ref(false)
const recruitmentPipelineRoundTypes = ref<RecruitmentPipeline.RoundType[]>([])
const espBasicRef = ref()
const jobDescRef = ref()
const espInternalDetailsRef = ref()
const espHiringTeamRef = ref()
const state = reactive<ReactiveParams>({
  status: undefined,
  baseForm: cloneDeep(JOB_POSITION_BASIC_FORM),
  jobDesc: '',
  internalDetailsForm: cloneDeep(JOB_POSITION_INTERNAL_DETAILS_FORM),
  hiringTeamForm: cloneDeep(JOB_POSITION_HIRING_TEAM_FORM)
})
const publicPath = ref('')
const isPublished = computed(() => isOpenStatus(state.status, JobStatusEnum.Published))
const copyUrl = async () => {
  if (await copyJobPublicUrl(publicPath.value)) ElMessage.success($t('jobPosition.linkCopied'))
  else ElMessage.error($t('jobPosition.linkCopyError'))
}
const internalDetailsRules: FormRules = {
  requisition_id: [
    { required: true, whitespace: true, message: $t('form.required'), trigger: 'blur' },
    { min: 4, max: 20, message: $t('jobPosition.internalDetailsLength', { min: 4, max: 20 }), trigger: 'blur' }
  ],
  num_of_openings: [
    { type: 'integer', required: true, min: 1, max: 50, message: $t('jobPosition.openingsInteger'), trigger: 'change' }
  ],
  department: [
    { required: true, message: $t('form.required'), trigger: 'change' }
  ]
}
const statusText = computed(() => typeof state.status === 'number'
  ? JobStatusEnum[state.status]
  : state.status)
const statusType = computed(() => {
  if (typeof state.status === 'number') return JobStatus[state.status]?.status ?? 'default'
  const colors: Record<string, 'warning' | 'success' | 'default'> = {
    DRAFT: 'warning',
    UNDER_REVIEW: 'warning',
    OPEN: 'success',
    ON_HOLD: 'warning',
    CLOSED: 'default'
  }
  return colors[state.status ?? ''] ?? 'default'
})
const templateOptions = computed(() => templateKind.value === 'questions'
  ? screeningForms.value.map(form => ({ label: form.name, value: form.id }))
  : templateKind.value === 'pipeline' ? pipelineOptions.value : evaluationOptions.value)

const questionPayload = (questions: ScreeningQuestion[]) => questions.map((question, order) => ({
  label: question.label, description: question.description, screening_question_type: question.screening_question_type,
  order, options: question.options, default_option: question.default_option,
  is_mandatory: question.is_mandatory, is_drop_down_multi_select: question.is_drop_down_multi_select,
  max_chars: question.max_chars
}))
const pipelinePayload = (rounds: RecruitmentPipeline.RoundParam[], omitExistingIds = false) =>
  rounds.map(({ id, public_id, round_type, name, description }, order) => ({
    id: omitExistingIds ? null : public_id ?? id ?? null, round_type, name, description, order
  }))
const evaluationPayload = (rounds: InterviewProcess.RoundParam[], omitExistingIds = false) =>
  rounds.map(({ round_type, name, description, interviewers, public_id }, order) => ({
    id: omitExistingIds ? null : public_id ?? null,
    round_type, name, description, interviewers: interviewers ?? [], order
  }))
function currentTabData(kind: 'questions'): ScreeningQuestion[]
function currentTabData(kind: 'pipeline'): RecruitmentPipeline.RoundParam[]
function currentTabData(kind: 'evaluation'): InterviewProcess.RoundParam[]
function currentTabData(kind: 'questions' | 'pipeline' | 'evaluation'): ScreeningQuestion[] | RecruitmentPipeline.RoundParam[] | InterviewProcess.RoundParam[]
function currentTabData(kind: 'questions' | 'pipeline' | 'evaluation'): ScreeningQuestion[] | RecruitmentPipeline.RoundParam[] | InterviewProcess.RoundParam[] {
  if (kind === 'questions') {
    if (!screeningFormRef.value) throw new Error('Screening editor is not ready')
    return screeningFormRef.value.getQuestions()
  }
  if (kind === 'pipeline') {
    if (!pipelineEditorRef.value) throw new Error('Pipeline editor is not ready')
    return pipelineEditorRef.value.getRounds()
  }
  if (!evaluationEditorRef.value) throw new Error('Evaluation editor is not ready')
  return evaluationEditorRef.value.getRounds()
}
const recordDefaultPipelineRounds = (rounds: RecruitmentPipeline.RoundParam[]) => {
  if (!recruitmentRounds.value.length) {
    savedTabData.pipeline = JSON.stringify(rounds)
  }
}
const openTemplateDialog = (kind: 'questions' | 'pipeline' | 'evaluation') => {
  try {
    const data = currentTabData(kind)
    const emptyEditTab = props.isEdit && (kind === 'questions' || kind === 'evaluation') && data.length === 0
    templateHasChanges.value = !emptyEditTab && JSON.stringify(data) !== savedTabData[kind]
    templateKind.value = kind
    templateSelection.value = ''
    templateDialogOpen.value = true
  } catch (error) {
    console.error('Cannot open template dialog', error)
    ElMessage.error($t('jobPosition.previewScreeningError'))
  }
}
const loadTemplate = async () => {
  if (!templateSelection.value || templateLoading.value) return
  templateLoading.value = true
  try {
    if (templateKind.value === 'questions') {
      const response = await getScreeningForm(String(templateSelection.value))
      if (!response?.success || !Array.isArray(response.result?.questions)) throw new Error('Screening template is missing')
      screeningQuestions.value = cloneDeep(response.result.questions).sort((a, b) => a.order - b.order)
      savedTabData.questions = JSON.stringify(questionPayload(screeningQuestions.value))
      questionEditorKey.value++
    } else if (templateKind.value === 'pipeline') {
      const response = await getRecruitmentPipelineDetail(templateSelection.value)
      if (!response?.success || !Array.isArray(response.result?.rounds)) throw new Error('Pipeline template is missing')
      recruitmentRounds.value = response.result.rounds.map(round => ({
        round_type: Number(round.round_type), name: round.name, description: round.description, order: round.order
      }))
      savedTabData.pipeline = JSON.stringify(pipelinePayload(recruitmentRounds.value))
      pipelineEditorKey.value++
    } else {
      const response = await getInterviewProcessDetail(templateSelection.value)
      if (!response?.success || !Array.isArray(response.result?.rounds)) throw new Error('Evaluation template is missing')
      evaluationRounds.value = response.result.rounds.map(round => ({
        round_type: Number(round.round_type), name: round.name, description: round.description, order: round.order,
        interviewers: (round.interviewers ?? []).map(user => typeof user === 'object' ? user.id : user)
      }))
      savedTabData.evaluation = JSON.stringify(evaluationPayload(evaluationRounds.value))
      evaluationEditorKey.value++
    }
    templateDialogOpen.value = false
  } catch (error) {
    console.error('Failed to load job template', error)
    ElMessage.error($t('jobPosition.templateLoadError'))
    templateSelection.value = ''
  } finally {
    templateLoading.value = false
  }
}

const findOptionLabel = (options: Form.FormSelect[], value: string | number): string | undefined => {
  for (const option of options) {
    if (String(option.value) === String(value)) return option.label
    const child = findOptionLabel(option.children ?? [], value)
    if (child) return child
  }
  return undefined
}

const previewFieldLabels = (prop: string): string[] => {
  const field = state.baseForm.find(item => item.prop === prop)
  const values: unknown[] = Array.isArray(field?.value) ? field.value : [field?.value]
  return values.flatMap(value => {
    if (value == null || value === '') return []
    if (typeof value !== 'string' && typeof value !== 'number') throw new Error(`Invalid ${prop} value`)
    const label = findOptionLabel(field?.options ?? [], value)
      ?? (prop === 'work_location' ? WorkLocation[String(value)]?.name : undefined)
    if (!label) throw new Error(`Unable to resolve ${prop} option: ${value}`)
    return [label]
  })
}

const openSavedPreview = () => {
  const id = route.params.id
  if (typeof id !== 'string') {
    ElMessage.error($t('jobPosition.previewOpenError'))
    return
  }
  const href = brandHref(router, `/${ROUTER_JOB_POSITION_LIST_PREVIEW}/${encodeURIComponent(id)}`)
  const page = window.open(href, '_blank')
  if (!page) {
    ElMessage.error($t('jobPosition.previewOpenError'))
    return
  }
  page.opener = null
}

const preview = () => {
  if (props.readOnly) {
    openSavedPreview()
    return
  }
  let employmentType: string
  let workArrangement: string
  let jobFunction: string
  let workLocation: string[]
  let questions: PreviewQuestion[]
  try {
    if (!screeningFormRef.value) throw new Error('Screening form is not ready')
    questions = screeningFormRef.value.getPreviewQuestions()
  } catch (error) {
    console.error('Failed to prepare screening questions for preview', error)
    ElMessage.error($t('jobPosition.previewScreeningError'))
    return
  }
  try {
    employmentType = previewFieldLabels('employment_type_id').join(', ')
    workArrangement = previewFieldLabels('work_arrangement_type_id').join(', ')
    jobFunction = previewFieldLabels('job_function').join(', ')
    workLocation = previewFieldLabels('work_location')
  } catch (error) {
    console.error('Failed to resolve job preview details', error)
    ElMessage.error($t('jobPosition.previewFieldsError'))
    return
  }
  let key = ''
  try {
    key = newPreviewStorageKey()
    sessionStorage.setItem(key, JSON.stringify({
      title: state.baseForm.find(item => item.prop === 'title')?.value ?? '',
      description: jobDescRef.value?.getContent() ?? state.jobDesc,
      employmentType,
      workArrangement,
      jobFunction,
      workLocation,
      screeningDisplayMode: screeningDisplayMode.value,
      questions
    }))
    const path = props.isEdit ? ROUTER_JOB_POSITION_EDIT_PREVIEW : ROUTER_JOB_POSITION_CREATE_PREVIEW
    const href = brandHref(router, { path: `/${path}`, query: { preview: key } })
    const page = window.open(href, '_blank')
    if (!page) throw new Error('Preview window blocked')
    page.opener = null
  } catch (error) {
    console.error('Failed to open job preview', error)
    ElMessage.error($t('jobPosition.previewOpenError'))
  } finally {
    if (key) {
      try {
        sessionStorage.removeItem(key)
      } catch (error) {
        console.error('Failed to remove temporary job preview data', error)
      }
    }
  }
}

const confirmStatusChange = (action: 'publish' | 'close') => {
  if (saving.value) return
  mittBus.emit(OPEN_DIALOG, {
    title: $t(action === 'publish' ? 'jobPosition.publishJob' : 'jobPosition.closeJob'),
    content: $t(action === 'publish' ? 'jobPosition.publishConfirm' : 'jobPosition.closeConfirm'),
    center: 'center',
    size: 'small',
    showCancelButton: true,
    cancelButtonText: $t('button.cancel'),
    confirmButtonText: $t('button.confirm'),
    confirm: async () => {
      if (saving.value) return
      saving.value = true
      showFullScreenLoading()
      try {
        await save(action)
      } catch (error) {
        console.error('Failed to change job status', error)
        ElMessage.error($t('jobPosition.jobStatusError'))
      } finally {
        tryHideFullScreenLoading()
        saving.value = false
      }
    }
  })
}

const save = async (action?: 'publish' | 'close' | 'saveAs') => {
  const statusAction = action === 'publish' || action === 'close'
  if (props.readOnly || (saving.value && !statusAction)) return
  const basicValid = await espBasicRef.value.validateFrom(null, null, false)
  const descValid = jobDescRef.value?.validate()
  const internalDetailsValid = await espInternalDetailsRef.value.validateFrom(null, null, false)
  const hiringTeamValid = await espHiringTeamRef.value.validateFrom(null, null, false)
  if (!basicValid || !descValid || !internalDetailsValid || !hiringTeamValid) {
    activeTab.value = !basicValid || !descValid
      ? 'description' : 'configuration'
    ElMessage.error($t('form.requiredError'))
    return
  }
  const baseForm = getObjectByForms(state.baseForm)
  if (isRemoteOnlyOnsite(baseForm.work_location ?? [], baseForm.work_arrangement_type_id)) {
    activeTab.value = 'description'
    ElMessage.error($t('jobPosition.remoteOnlyOnsite'))
    return
  }
  const detailForm = {
    description: jobDescRef.value.getContent()
  }
  const displayMode = displayModeOptions.value.find(option => option.id === (screeningDisplayMode.value === 'description' ? 0 : 1))
  if (!displayMode) {
    ElMessage.error($t('jobPosition.fieldsLoadError'))
    return
  }
  const emailPayload = automatedEmailPayload(automatedEmails, automatedEmailEnabled)
  if (!emailPayload) {
    activeTab.value = 'configuration'
    ElMessage.error($t('jobPosition.automatedEmailTemplateRequired'))
    return
  }
  const formData: Record<string, any> = {
    ...baseForm,
    ...detailForm,
    ...getObjectByForms(state.internalDetailsForm),
    ...getObjectByForms(state.hiringTeamForm),
    application_questions_display_mode: displayMode.id,
    automated_emails: emailPayload
  }
  try {
    if (!screeningFormRef.value) throw new Error('Screening editor is not ready')
    if (!screeningFormRef.value.validateQuestions()) {
      activeTab.value = 'questions'
      return
    }
    formData.screening_questions = questionPayload(currentTabData('questions'))
    formData.recruitment_pipeline_rounds = pipelinePayload(currentTabData('pipeline'), action === 'saveAs')
    formData.evaluation_plan_rounds = evaluationPayload(currentTabData('evaluation'), action === 'saveAs')
  } catch (error) {
    console.error('Failed to collect job application fields', error)
    ElMessage.error($t('jobPosition.previewScreeningError'))
    return
  }
  if (!formData.recruitment_pipeline_rounds.length) {
    activeTab.value = 'pipeline'
    ElMessage.error($t('jobPosition.recruitmentStageRequired'))
    return
  }
  if (!formData.evaluation_plan_rounds.length) {
    activeTab.value = 'evaluation'
    ElMessage.error($t('jobPosition.evaluationRoundRequired'))
    return
  }
  formData.hiring_managers = state.hiringTeamForm.find(item => item.prop === 'hiring_managers')?.value ?? []
  formData.employment_type = formData.employment_type_id
  formData.work_arrangement_type = formData.work_arrangement_type_id
  delete formData.employment_type_id
  delete formData.work_arrangement_type_id
  if (props.isEdit && action !== 'saveAs') {
    formData.id = props.id
  }
  const payload = formData as JobPosition.JonPositionInfo
  if (!statusAction) saving.value = true
  let saved = false
  try {
    if (action === 'saveAs') {
      try {
        const { value } = await ElMessageBox.prompt($t('jobPosition.saveAsTitle'), $t('interviewProcess.saveAs'), {
          confirmButtonText: $t('button.confirm'),
          cancelButtonText: $t('button.cancel'),
          inputValue: '',
          inputPlaceholder: $t('jobPosition.jobTitle'),
          inputValidator: (val: string) => {
            const title = (val ?? '').trim()
            return (title.length > 0 && title.length <= 100) || $t('jobPosition.saveAsTitleValidation')
          }
        })
        payload.title = value.trim()
      } catch (error) {
        if (error === 'cancel' || error === 'close') return
        throw error
      }
    }
    if (statusAction && !props.id) throw new Error('Job position ID is missing')
    if (props.isEdit && action !== 'saveAs' && !props.id) throw new Error('Job position ID is missing')
    const res = action === 'saveAs'
      ? await saveAsJobPosition(payload)
      : props.isEdit ? await editJobPosition(payload) : await createJobPosition(payload)
    if (res?.success) {
      saved = true
      if (statusAction && props.id) {
        savedTabData.questions = JSON.stringify(formData.screening_questions)
        savedTabData.pipeline = JSON.stringify(formData.recruitment_pipeline_rounds)
        savedTabData.evaluation = JSON.stringify(formData.evaluation_plan_rounds)
        const statusResult = action === 'publish'
          ? await publishJobPosition(props.id)
          : await closeJobPosition(props.id)
        if (!statusResult?.success || statusResult.result !== true) {
          ElMessage.error($t('jobPosition.jobStatusAfterSaveError'))
          return
        }
      }
      ElMessage.success({ message: statusAction ? $t(action === 'publish' ? 'jobPosition.publishSuccess' : 'jobPosition.closeSuccess') : $t('message.saveSuc') })
      if (props.isEdit) {
        goBack()
      } else {
        router.replace({
          path: `/${ROUTER_JOB_POSITION}`
        })
      }
      return
    }
    ElMessage.error({ message: res?.message || $t('jobPosition.jobSaveError') })
  } catch (error) {
    console.error('Failed to save job position', error)
    ElMessage.error($t(saved && statusAction ? 'jobPosition.jobStatusAfterSaveError' : 'jobPosition.jobSaveError'))
  } finally {
    if (!statusAction) saving.value = false
  }
}

const changeForm = (item: Form.FormItem) => {
  if (item.prop === 'work_location') {
    disabledWorkLocation(item)
  }
}

// Fill the dropdowns from one API call
const setOptions = (
  form: Form.FormItem[],
  prop: string,
  list?: JobPosition.FieldOption[],
  includeEmail = false
) => {
  const item = form.find(info => info.prop === prop)
  if (item) {
    item.options = (list ?? []).map(data => ({
      label: data.name,
      value: data.id,
      ...(includeEmail ? { subLabel: data.email } : {})
    }))
  }
}
const showFullTagText = (event: MouseEvent) => {
  const tag = (event.target as HTMLElement).closest('.el-select__tags-text') as HTMLElement | null
  if (tag && !tag.title) tag.title = tag.textContent?.trim() ?? ''
}
getJobFieldsData().then(res => {
  const data = res.result
  if (!res.success || !data) {
    throw new Error(res.message || 'Job fields are missing')
  }
  if (!Array.isArray(data.experience_level_types) || !Array.isArray(data.job_functions) || !Array.isArray(data.currency_types) ||
      !Array.isArray(data.expat_sponsorship_types) || !data.expat_sponsorship_types.some(option => option.id === 0) ||
      !Array.isArray(data.departments) || !Array.isArray(data.interviewers) || !Array.isArray(data.job_questions_display_mode) ||
      !Array.isArray(data.email_templates) ||
      ![0, 1].every(id => data.job_questions_display_mode.some(option => option.id === id && !!option.name)) ||
      data.job_questions_display_mode.some(option => option.id !== 0 && option.id !== 1)) {
    throw new Error('Job function, experience level, department, interviewer or application display mode options are missing or invalid')
  }
  displayModeOptions.value = data.job_questions_display_mode
  emailTemplates.value = data.email_templates
  setOptions(state.baseForm, 'employment_type_id', data.employment_types)
  setOptions(state.baseForm, 'work_arrangement_type_id', data.work_arrangement_types)
  setOptions(state.baseForm, 'experience_level_type', data.experience_level_types)
  setOptions(state.baseForm, 'job_function', data.job_functions)
  setOptions(state.baseForm, 'expat_sponsorship', data.expat_sponsorship_types)
  setOptions(state.internalDetailsForm, 'salary_currency', data.currency_types)
  setOptions(state.internalDetailsForm, 'application_questions_display_mode', data.job_questions_display_mode)
  const departmentItem = state.internalDetailsForm.find(field => field.prop === 'department')
  if (departmentItem) {
    departmentItem.options = buildJobDepartmentOptions(data.departments)
  }
  setOptions(state.hiringTeamForm, 'recruiters', data.recruiters, true)
  setOptions(state.hiringTeamForm, 'hiring_managers', data.hiring_managers, true)
  pipelineOptions.value = data.recruitment_pipelines.map(option => ({ label: option.name, value: option.id }))
  evaluationOptions.value = data.evaluation_plans.map(option => ({ label: option.name, value: option.id }))
  if (!Array.isArray(data.evaluation_plan_round_types) || !Array.isArray(data.recruitment_pipeline_round_types)
      || !Array.isArray(data.screening_questions_forms) || !Array.isArray(data.screening_question_types)) {
    throw new Error('Job form options or types are missing')
  }
  evaluationPlanRoundTypes.value = data.evaluation_plan_round_types
  recruitmentPipelineRoundTypes.value = data.recruitment_pipeline_round_types
  screeningForms.value = data.screening_questions_forms
  screeningQuestionTypes.value = data.screening_question_types
  interviewers.value = data.interviewers
}).catch(error => {
  interviewersError.value = true
  console.error('Failed to load job fields', error)
  ElMessage.error($t('jobPosition.fieldsLoadError'))
})

const disabledWorkLocation = (item: Form.FormItem) => {
  if (item?.value?.length > 0) {
    const value = item?.value?.[0]
    if (value >= WorkLocationEnum.CZECH || value === WorkLocationEnum.REMOTE) {
      item.options = item.options?.map((info: Form.FormSelect) => {
        if (info.label === $t('workLocationEnum.china')) {
          info.disabled = true
          info?.children?.forEach((child: Form.FormSelect) => {
            child.disabled = true
          })
        }
        return info
      })
    } else {
      item.options = item.options?.map((info: Form.FormSelect) => {
        if (info.label !== $t('workLocationEnum.china')) {
          info.disabled = true
          info?.children?.forEach((child: Form.FormSelect) => {
            child.disabled = true
          })
        }
        return info
      })
    }
    item.defaultExpendKeys = item?.value ?? []
  } else {
    item.options = item.options?.map((info: Form.FormSelect) => {
      info.disabled = false
      info?.children?.forEach((child: Form.FormSelect) => {
        child.disabled = false
      })
      return info
    })
  }
  return item
}

const getFormsByRes = (
  forms: Form.FormItem[],
  res: JobPosition.JobPositionDetail,
  formRef: any
) => {
  return forms.map((item: Form.FormItem) => {
    const responseFields: Record<string, keyof JobPosition.JobPositionDetail> = {
      employment_type_id: 'employment_type',
      work_arrangement_type_id: 'work_arrangement_type'
    }
    const prop = responseFields[item.prop] ?? (item.prop as keyof JobPosition.JobPositionDetail)
    if (['hr_coordinators', 'publish_channel', 'work_location', 'recruiters', 'hiring_managers'].includes(item.prop)) {
      const list = (res?.[prop] ?? []) as (CommonEnum.enumItem | string | number)[]
      item.value = list.map(info => {
        return typeof info === 'object' ? info.value ?? info.id : info
      })
    } else {
      if (isArray(res?.[prop])) {
        const arrVal = res?.[prop] as CommonEnum.enumItem[]
        item.value = arrVal.map((info: CommonEnum.enumItem) => {
          return info.value
        })
      } else if (item.prop === 'application_questions_display_mode') {
        item.value = res.application_questions_display_mode === 'WITH_DESCRIPTION' || res.application_questions_display_mode === 0 ? 0 : 1
      } else if (item.prop === 'num_of_openings' && (res?.[prop] == null || res?.[prop] === '')) {
        item.value = 1
      } else if (item.prop === 'expat_sponsorship' && res?.[prop] == null) {
        item.value = 0
      } else {
        item.value = res?.[prop]
      }
    }
    if (item.type === FormItemTypeEnum.TREE_MULTIPLE_SELECT) {
      item.defaultExpendKeys = item?.value ?? []
    }
    formRef &&
      formRef.changeFormModel({
        prop: item.prop,
        value: item.value
      })
    return item
  })
}
const loadJobPositionDetails = async (id: string | number): Promise<JobPosition.JobPositionDetail> => {
  const preloaded = route.meta.jobPositionDetails
  if (preloaded) delete route.meta.jobPositionDetails
  if (preloaded?.id === String(id)) return preloaded.detail
  const response = await getJobPositionDetail(id)
  if (!response?.success || !response.result) throw new Error('Job details are missing')
  return response.result
}
const initData = () => {
  if (props.id) {
    loadJobPositionDetails(props.id).then(result => {
      if (result.application_questions_display_mode !== 'WITH_DESCRIPTION' && result.application_questions_display_mode !== 'SEPARATE_TABS' &&
          result.application_questions_display_mode !== 0 && result.application_questions_display_mode !== 1) {
        throw new Error('Invalid application questions display mode')
      }
      for (const key of Object.keys(automatedEmails) as (keyof JobPosition.AutomatedEmails)[]) {
        automatedEmails[key] = result.automated_emails?.[key] ?? null
        automatedEmailEnabled[key] = !!automatedEmails[key]
      }
      state.status = result?.status ?? 0
      publicPath.value = result?.public_path ?? ''
      state.baseForm = getFormsByRes(state.baseForm, result, espBasicRef.value)
      state.jobDesc = jobRichTextToHtml(result?.description)
      const index = state.baseForm.findIndex(item => item.prop === 'work_location')
      if (index !== -1) {
        state.baseForm[index] = disabledWorkLocation(state.baseForm[index])
      }
      state.internalDetailsForm = getFormsByRes(state.internalDetailsForm, result, espInternalDetailsRef.value)
      state.hiringTeamForm = getFormsByRes(state.hiringTeamForm, result, espHiringTeamRef.value)
      screeningQuestions.value = [...(result.screening_questions ?? [])].sort((a, b) => a.order - b.order)
      recruitmentRounds.value = [...(result.recruitment_pipeline_rounds ?? [])]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map(round => ({ ...round, public_id: typeof round.id === 'string' ? round.id : undefined }))
      evaluationRounds.value = [...(result.evaluation_plan_rounds ?? [])]
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        .map(round => ({ ...round, public_id: typeof round.id === 'string' ? round.id : undefined }))
      savedTabData.questions = JSON.stringify(questionPayload(screeningQuestions.value))
      savedTabData.pipeline = JSON.stringify(pipelinePayload(recruitmentRounds.value))
      savedTabData.evaluation = JSON.stringify(evaluationPayload(evaluationRounds.value))
      jobReady.value = true
    }).catch(error => {
      console.error('Failed to load job details', error)
      ElMessage.error($t('jobPosition.previewJobLoadError'))
    })
  }
}
const goBack = () => {
  if (router?.options?.history?.state?.back) {
    router.go(-1)
    return
  }
  router.replace({
    path: `/${ROUTER_JOB_POSITION}`
  })
}
onMounted(() => {
  if (props.isEdit) {
    initData()
  }
})
</script>
<style lang="less" scoped>
@import '@/styles/interviewer-select.less';

@media (min-width: 992px) {
  .basic-information-form :deep(.el-col) { flex: 0 0 0 20%; max-width: 20%; }
  .basic-information-form :deep(.el-col:first-child) { flex-basis: 40%; max-width: 40%; }
  .basic-information-form :deep(.el-col:nth-child(2)),
  .basic-information-form :deep(.el-col:nth-child(3)),
  .basic-information-form :deep(.el-col:nth-child(4)),
  .basic-information-form :deep(.el-col:nth-child(5)),
  .basic-information-form :deep(.el-col:nth-child(6)),
  .basic-information-form :deep(.el-col:nth-child(7)) { flex-basis: 20%; max-width: 20%; }
}
@media (max-width: 991px) {
  .basic-information-form :deep(.el-col) { flex: 0 0 50%; max-width: 50%; }
}
@media (max-width: 600px) {
  .basic-information-form :deep(.el-col) { flex: 0 0 100%; max-width: 100%; }
}

.template-select { width: 100%; margin-top: 16px; }
.automated-email-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin:1.4em -10px 0 -10px;}
.automated-email-field { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; min-width: 0; padding: 0 10px; }
.automated-email-field .el-checkbox { min-width: 0; height: auto; }
.automated-email-field :deep(.el-checkbox__label) { white-space: normal; }
.automated-email-field :deep(.el-select) { width: 100% !important; }
@media (max-width: 700px) {
  .automated-email-row { grid-template-columns: minmax(0, 1fr); gap: 12px; }
}


.job-tabs {
  padding: .8em 0 0;
  --el-tabs-header-height: 32px;

  :deep(.el-tabs__nav-wrap::after),
  :deep(.el-tabs__active-bar) {
    display: none;
  }

  :deep(.el-tabs__item) {
    padding: 0 1em !important;
    margin-right: .5em;
    color: var(--color-gray2);
    font-family: var(--font-family-bold);
    line-height: 1;

    &:hover {
      color: var(--el-color-primary);
    }
    &.is-active {
      background-color: var(--el-color-primary);
      color: var(--el-color-white);
      border-radius: var(--el-border-radius-round);
    }
  }
}
.tab-subtitle {
  color: var(--el-text-color-secondary);
  margin-bottom: 1em;
  font-size:13px;
}
</style>

<style lang="less">
.job-function-dropdown.el-select-dropdown {
  .el-select-dropdown__wrap { max-height: min(274px, 35vh); }
  .el-select-dropdown__item {
    height: auto;
    min-height: 34px;
    line-height: 1.4;
    padding: 8px 20px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}
</style>
