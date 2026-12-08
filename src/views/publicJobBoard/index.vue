<template>
  <CandidateLayout class="public-board" :board-path="boardPath" :name="board?.name" :logo-url="headerLogo"
    :banner-url="board && !error ? banner : undefined" :hide-footer="!!board && board.subscription_tier !== 'CORE'" @banner-error="bannerFailed">
    <template #search>
      <JobHeaderSearch :model-value="searchForm" :fields="fields" show-job-category @search="search" @reset="reset" />
    </template>
    <el-alert v-if="error" :title="$t('jobPosition.jobsLoadError')" type="error" :closable="false" />
    <template v-else-if="board">
      <main class="board-content">
        <JobPreview v-if="jobId" :key="jobId" :board-path="boardPath" @submitted="load" />
        <section v-else class="jobs-list" v-loading="loading">
            <el-alert v-if="listError" :title="$t('jobPosition.jobsLoadError')" type="error" :closable="false" />
            <el-empty v-else-if="!loading && !jobs.length" :description="$t('jobPosition.noJobs')" />
            <template v-if="fields">
              <JobCard v-for="job in jobs" :key="job.id" :job="job" :fields="fields" @open="openJob" />
            </template>
            <el-pagination v-if="total > pageSize" layout="prev, pager, next" :total="total"
              :page-size="pageSize" :current-page="pageNum" @current-change="changePage" />
        </section>
      </main>
    </template>
  </CandidateLayout>
</template>

<script setup lang="ts">
import { getPublicBoard, getPublicBoardFilters, getPublicBoardJobs, resolveJobLogoUrl, type CandidateJobSummary, type PublicJobBoard } from '@/api/modules/jobs'
import type JobPosition from '@/api/interface/jobPosition'
import { useLocale } from '@/hooks/useLocale'
import CandidateLayout from '@/layout/CandidateLayout.vue'
import JobCard from '@/views/jobs/JobCard.vue'
import JobPreview from '@/views/jobs/JobPreview.vue'
import JobHeaderSearch from '@/views/jobs/JobHeaderSearch.vue'
import { copyJobSearch, emptyJobSearch } from '@/views/jobs/jobSearch'
import { useCandidateSearchStore } from '@/store/modules/candidateSearch'

const route = useRoute()
const router = useRouter()
const { $t } = useLocale()
const searchStore = useCandidateSearchStore()
const boardPath = computed(() => typeof route.params.boardPath === 'string' ? route.params.boardPath : '')
const jobId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const board = ref<PublicJobBoard>()
const fields = ref<JobPosition.JobSearchFields>()
const jobs = ref<CandidateJobSummary[]>([])
const error = ref(false)
const listError = ref(false)
const loading = ref(false)
const pageNum = ref(1)
const pageSize = 20
const total = ref(0)
const headerLogo = computed(() => board.value?.header_logo_url ? resolveJobLogoUrl(board.value.header_logo_url) : '')
const banner = computed(() => board.value?.banner_url ? resolveJobLogoUrl(board.value.banner_url) : '')
watch([() => route.fullPath, board], () => {
  if ((route.name === 'public-job-board' || route.name === 'public-job-detail') && board.value)
    document.title = `${board.value.name} - Jobs`
})
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
const originalIcon = icon?.getAttribute('href') ?? ''
const originalIconType = icon?.getAttribute('type') ?? ''
const restoreIcon = () => {
  if (!icon) return
  icon.setAttribute('href', originalIcon)
  icon.setAttribute('type', originalIconType)
}
const searchForm = reactive(emptyJobSearch())
let appliedSearch = emptyJobSearch()
let version = 0
const load = async () => {
  const current = ++version
  loading.value = true
  listError.value = false
  try {
    const { jobStatuses, ...filters } = appliedSearch
    const response = await getPublicBoardJobs(boardPath.value, { ...filters, pageNum: pageNum.value, pageSize })
    if (!response?.success || !response.result || !Array.isArray(response.result.data_list)) throw new Error('Invalid jobs response')
    if (current !== version) return
    jobs.value = response.result.data_list
    total.value = response.result.total_count
  } catch (cause) {
    if (current !== version) return
    console.error('Failed to load public jobs', cause)
    listError.value = true
  } finally {
    if (current === version) loading.value = false
  }
}
const search = async () => {
  appliedSearch = copyJobSearch(searchForm)
  pageNum.value = 1
  if (jobId.value) await router.push({ name: 'public-job-board', params: { boardPath: boardPath.value } })
  await load()
}
const reset = () => { Object.assign(searchForm, emptyJobSearch()); void search() }
const changePage = (page: number) => { pageNum.value = page; void load() }
const openJob = (id: string) => {
  void router.push({ name: 'public-job-detail', params: { boardPath: boardPath.value, id } })
}
const bannerFailed = () => {
  console.error('Failed to load job board banner')
  ElMessage.error($t('tenantManagement.logoLoadError'))
}
watch(boardPath, async path => {
  const current = ++version
  board.value = undefined
  restoreIcon()
  fields.value = undefined
  error.value = false
  Object.assign(searchForm, emptyJobSearch())
  appliedSearch = emptyJobSearch()
  if (searchStore.pending) {
    Object.assign(searchForm, copyJobSearch(searchStore.pending))
    appliedSearch = copyJobSearch(searchStore.pending)
    searchStore.pending = null
  }
  pageNum.value = 1
  try {
    const [boardResponse, fieldsResponse] = await Promise.all([getPublicBoard(path), getPublicBoardFilters(path)])
    if (!boardResponse?.success || !boardResponse.result || !fieldsResponse?.success || !fieldsResponse.result ||
        !Array.isArray(fieldsResponse.result.job_functions) || !Array.isArray(fieldsResponse.result.expat_sponsorship_types)) throw new Error('Invalid board response')
    if (current !== version) return
    board.value = boardResponse.result
    if (icon && boardResponse.result.favicon_url) {
      icon.removeAttribute('type')
      icon.setAttribute('href', resolveJobLogoUrl(boardResponse.result.favicon_url))
    }
    fields.value = fieldsResponse.result
    void load()
  } catch (cause) {
    if (current !== version) return
    console.error('Failed to load public job board', cause)
    error.value = true
  }
}, { immediate: true })
onBeforeUnmount(() => { version++; restoreIcon() })
</script>

<style scoped lang="less">
.board-content { padding: 0 24px 28px; max-width: 1500px; margin: auto; }
.jobs-list { width: min(100%, 960px); margin: 0 auto; min-height: 120px; margin-top:25px;}
.jobs-list :deep(.job-card + .job-card) { margin-top: 16px; }
.el-pagination { margin-top: 16px; }
</style>
