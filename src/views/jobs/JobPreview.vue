<template>
  <div class="job-details" :class="{ 'public-job-details': boardPath }">
    <div v-if="submitted" class="application-success">
      <h1>{{ $t('jobPosition.applicationThankYou') }}</h1>
      <p>{{ $t('jobPosition.applicationReceived') }}</p>
      <el-button type="primary" @click="exploreJobs">{{ $t('jobPosition.exploreCompanyJobs', { company: companyName }) }}</el-button>
    </div>
    <div v-else v-loading="loading" class="preview-content">
      <el-alert v-if="loadError" :title="$t('jobPosition.previewJobLoadError')" type="error" :closable="false" />
      <JobPositionPreview v-if="preview" embedded :preview-data="preview" :company-name="companyName"
        :company-logo-url="logoUrl" :published-at="publishedAt" :applied-at="appliedAt" :submitting="submitting" @submit="apply">
        <template v-if="boardPath || showBackToJobs" #title-actions>
          <el-button class="btn-light" @click="backToJobs">{{ $t('jobPosition.backToJobs') }}</el-button>
        </template>
      </JobPositionPreview>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getJob, getJobsFilters, getPublicBoardJob, getPublicBoardFilters, resolveJobLogoUrl, submitApplication, submitPublicApplication, type ApplicationData } from '@/api/modules/jobs'
import { ROUTER_JOBS } from '@/router/routerName'
import { useLocale } from '@/hooks/useLocale'
import { WorkLocation } from '@/enums/workLocationEnum'
import JobPositionPreview from '@/views/jobPosition/JobPositionPreview.vue'
import { toPreviewQuestions, type JobPreview } from '@/views/jobPosition/jobPreview'

const props = defineProps<{ boardPath?: string; showBackToJobs?: boolean }>()
const emit = defineEmits<{ (event: 'submitted'): void }>()
const route = useRoute()
const router = useRouter()
const { $t } = useLocale()
const loading = ref(true)
const submitting = ref(false)
const submitted = ref(false)
const loadError = ref(false)
const preview = ref<JobPreview>()
const companyName = ref('')
const companyId = ref('')
const logoUrl = ref('')
const publishedAt = ref<string | null>(null)
const appliedAt = ref<string | null>(null)
let disposed = false
const apply = async (data: ApplicationData, resume: File) => {
  if (submitting.value || appliedAt.value || typeof route.params.id !== 'string') return
  submitting.value = true
  try {
    const response = props.boardPath
      ? await submitPublicApplication(props.boardPath, route.params.id, data, resume)
      : await submitApplication(route.params.id, data, resume)
    if (!response.success) throw new Error('Application was not accepted')
    if (!disposed) {
      submitted.value = true
      emit('submitted')
    }
  } catch (error) {
    console.error('Failed to submit job application', error)
    if (!disposed) ElMessage.error($t('jobPosition.applicationSubmitError'))
  } finally {
    if (!disposed) submitting.value = false
  }
}
const exploreJobs = () => props.boardPath
  ? router.push({ name: 'public-job-board', params: { boardPath: props.boardPath } })
  : router.push({ path: `/${ROUTER_JOBS}`, query: { company: companyId.value, companyName: companyName.value } })
const backToJobs = () => props.boardPath
  ? router.push({ name: 'public-job-board', params: { boardPath: props.boardPath } })
  : router.push({ name: ROUTER_JOBS })

onMounted(async () => {
  try {
    const id = route.params.id
    if (typeof id !== 'string' || !id) throw new Error('Job ID missing')
    const [jobResponse, fieldsResponse] = props.boardPath
      ? await Promise.all([getPublicBoardJob(props.boardPath, id), getPublicBoardFilters(props.boardPath)])
      : await Promise.all([getJob(id), getJobsFilters()])
    const job = jobResponse.result
    const fields = fieldsResponse.result
    if (!jobResponse.success || !job || !fieldsResponse.success || !fields ||
        !Array.isArray(fields.employment_types) || !Array.isArray(fields.work_arrangement_types) ||
        !Array.isArray(fields.job_functions) || !Array.isArray(fields.screening_question_types) || !Array.isArray(job.work_location) || !job.company_id) {
      throw new Error('Job preview data missing')
    }
    const employmentType = fields.employment_types.find(item => item.id === job.employment_type)?.name
    const workArrangement = fields.work_arrangement_types.find(item => item.id === job.work_arrangement_type)?.name
    const jobFunction = job.job_function == null ? '' : fields.job_functions.find(item => item.id === job.job_function)?.name
    if (!employmentType || !workArrangement || jobFunction === undefined) throw new Error('Job preview field options missing')
    const mode = job.application_questions_display_mode
    if (mode !== 0 && mode !== 1 && mode !== 'WITH_DESCRIPTION' && mode !== 'SEPARATE_TABS') throw new Error('Invalid display mode')
    const workLocation = job.work_location.map(value => {
      const location = WorkLocation[String(value)]
      if (!location) throw new Error(`Unknown work location: ${value}`)
      return location.name
    })
    const questions = [...(job.screening_questions ?? [])].sort((a, b) => a.order - b.order)
    if (disposed) return
    preview.value = {
      title: job.title, description: job.description, employmentType, workArrangement, jobFunction, workLocation,
      screeningDisplayMode: mode === 0 || mode === 'WITH_DESCRIPTION' ? 'description' : 'tab',
      questions: toPreviewQuestions(questions, fields.screening_question_types)
    }
    companyName.value = job.company_name
    companyId.value = job.company_id
    publishedAt.value = job.published_at
    appliedAt.value = job.applied_at ?? null
    logoUrl.value = job.company_logo_url ? resolveJobLogoUrl(job.company_logo_url) : ''
  } catch (error) {
    console.error('Failed to load job preview', error)
    if (!disposed) loadError.value = true
  } finally {
    if (!disposed) loading.value = false
  }
})
onBeforeUnmount(() => {
  disposed = true
})
</script>

<style lang="less" scoped>
.job-details { padding: 2.3em 2em 0.5rem; height: 100%; overflow: auto; }
.public-job-details { padding-top: 25px; }
.public-job-details :deep(.job-preview) { padding-top: 0; }
.preview-content { min-height: 120px; }
.application-success { margin: 40px auto; max-width: 750px; text-align: center; }
.application-success h1 {font-size: 24px;}
.application-success p { margin: 20px 0 50px 0; font-size: 14px; }
</style>
