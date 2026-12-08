<template>
  <CandidateLayout class="jobs-page standalone-jobs">
    <template #search>
      <JobHeaderSearch :model-value="searchForm" :fields="fields" :date-applied="isApplications" @search="search" @reset="reset" />
    </template>
    <el-alert v-if="companyId && !jobId" class="company-jobs-alert" :title="$t('jobPosition.companyJobsFilter', { company: companyName })" type="info" :closable="false" />
    <div class="jobs-results" :class="{ 'has-detail': jobId }">
      <JobPreview v-if="jobId" :key="jobId" show-back-to-jobs @submitted="loadJobs" />
      <section v-else class="jobs-list" v-loading="listLoading">
        <el-alert v-if="listError" :title="$t('jobPosition.jobsLoadError')" type="error" :closable="false" />
        <el-empty v-else-if="!listLoading && searched && !jobs.length" :description="$t(isApplications ? 'jobPosition.noApplications' : 'jobPosition.noJobs')" />
        <template v-if="fields">
          <JobCard v-for="job in jobs" :key="'application_id' in job ? job.application_id : job.id" :job="job" :fields="fields"
            :unavailable="'can_view_job' in job && !job.can_view_job" @open="openJob" />
        </template>
        <el-pagination v-if="total > pageSize" layout="prev, pager, next" :total="total"
          :page-size="pageSize" :current-page="pageNum" @current-change="changePage" />
      </section>
    </div>
  </CandidateLayout>
</template>

<script setup lang="ts">
import { getJobs, getApplications, type CandidateJobSummary, type CandidateApplication } from '@/api/modules/jobs'
import type JobPosition from '@/api/interface/jobPosition'
import JobCard from './JobCard.vue'
import JobPreview from './JobPreview.vue'
import { ROUTER_APPLICATIONS, ROUTER_APPLICATIONS_DETAIL, ROUTER_JOBS, ROUTER_JOBS_DETAIL } from '@/router/routerName'
import { useLocale } from '@/hooks/useLocale'
import CandidateLayout from '@/layout/CandidateLayout.vue'
import JobHeaderSearch from './JobHeaderSearch.vue'
import { copyJobSearch, emptyJobSearch, loadJobSearchFields } from './jobSearch'
import { useCandidateSearchStore } from '@/store/modules/candidateSearch'

const { $t } = useLocale()
const searchForm = reactive(emptyJobSearch())
const searchStore = useCandidateSearchStore()
const fields = ref<JobPosition.JobSearchFields>()
const jobs = ref<(CandidateJobSummary | CandidateApplication)[]>([])
const router = useRouter()
const route = useRoute()
const isApplications = computed(() => route.name === ROUTER_APPLICATIONS || route.name === ROUTER_APPLICATIONS_DETAIL)
const jobId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const companyId = ref(typeof route.query.company === 'string' ? route.query.company : '')
const companyName = ref(typeof route.query.companyName === 'string' ? route.query.companyName : '')
const listLoading = ref(false)
const listError = ref(false)
const searched = ref(false)
const total = ref(0)
const pageNum = ref(1)
const pageSize = 20
let searchVersion = 0
let appliedSearch = emptyJobSearch()

const openJob = (id: string) => {
  void router.push({ name: isApplications.value ? ROUTER_APPLICATIONS_DETAIL : ROUTER_JOBS_DETAIL, params: { id } })
}
const loadJobs = async () => {
  const version = ++searchVersion
  listLoading.value = true
  listError.value = false
  searched.value = true
  jobs.value = []
  total.value = 0
  try {
    const { title, jobStatuses, jobPostedDateType, expatSponsorshipTypes, ...filters } = appliedSearch
    const params = { ...filters, ...(title ? { title } : {}), ...(companyId.value ? { companyId: companyId.value } : {}), pageNum: pageNum.value, pageSize }
    const response = isApplications.value
      ? await getApplications({ ...params, jobAppliedDateType: jobPostedDateType })
      : await getJobs({ ...params, jobPostedDateType, expatSponsorshipTypes })
    if (!response?.success || !response.result || !Array.isArray(response.result.data_list)) throw new Error('Job search response missing')
    if (version !== searchVersion) return
    jobs.value = response.result.data_list
    total.value = response.result.total_count
  } catch (error) {
    if (version !== searchVersion) return
    console.error('Failed to search jobs', error)
    listError.value = true
  } finally {
    if (version === searchVersion) listLoading.value = false
  }
}
const search = async () => {
  appliedSearch = copyJobSearch(searchForm)
  pageNum.value = 1
  if (jobId.value) await router.push({ name: isApplications.value ? ROUTER_APPLICATIONS : ROUTER_JOBS })
  await loadJobs()
}
const reset = () => {
  companyId.value = ''
  companyName.value = ''
  if (route.query.company) void router.replace({ path: route.path })
  Object.assign(searchForm, emptyJobSearch())
  void search()
}
const changePage = (page: number) => {
  pageNum.value = page
  void loadJobs()
}
watch(() => [route.name, route.query.company, route.query.companyName], () => {
  if (jobId.value) return
  const nextCompanyId = typeof route.query.company === 'string' ? route.query.company : ''
  const nextCompanyName = typeof route.query.companyName === 'string' ? route.query.companyName : ''
  if (nextCompanyId === companyId.value && nextCompanyName === companyName.value) return
  companyId.value = nextCompanyId
  companyName.value = nextCompanyName
  pageNum.value = 1
  void loadJobs()
})
onMounted(async () => {
  if (!isApplications.value && searchStore.pending) {
    Object.assign(searchForm, searchStore.pending)
    appliedSearch = copyJobSearch(searchForm)
    searchStore.pending = null
  }
  try {
    fields.value = await loadJobSearchFields()
    void loadJobs()
  } catch (error) {
    console.error('Failed to load job filters', error)
    ElMessage.error($t('jobPosition.fieldsLoadError'))
  }
})
onBeforeUnmount(() => {
  searchVersion++
})
</script>

<style lang="less" scoped>
.standalone-jobs .company-jobs-alert, .standalone-jobs .jobs-results { max-width: 1500px; margin: 24px auto 28px; padding: 0 24px 28px; }
.standalone-jobs .jobs-results { overflow: visible; }
.standalone-jobs .jobs-results.has-detail { margin-top: 0; }
.has-detail :deep(.job-details) { padding-top: 25px; }
.has-detail :deep(.job-preview) { padding-top: 0; }
.jobs-results { flex: 1 1 0; min-height: 0; overflow-y: auto; margin-bottom: 28px; padding: 0 24px 28px;}
.jobs-list { width: min(100%, 960px); margin: 0 auto; min-height: 120px; }
.jobs-list :deep(.job-card + .job-card) { margin-top: 16px; }
.el-pagination { margin-top: 16px; }
</style>
