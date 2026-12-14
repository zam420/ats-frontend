<template>
  <EspMain :title="$t('talentPool.title')">
    <el-tabs v-model="activeTab" class="ats-tabs">
      <el-tab-pane :label="$t('talentPool.title')" name="directory">
    <el-alert v-if="loadError" class="load-error" :title="$t('talentPool.loadError')" type="error" :closable="false" show-icon>
      <el-button size="small" @click="retryLoad">{{ $t('myInterviews.retry') }}</el-button>
    </el-alert>
    <div v-loading="loading" class="directory">
      <EspTable v-if="activeTab === 'directory'" ref="candidateTable" :columns="candidateColumns" :request-api="loadCandidates"
        :is-front-pagination="false" :is-set-col="false" :is-custom-header="true" row-key="id">
        <template #cv_title="{ row }">{{ row.cv_title || '-' }}</template>
        <template #resume_name="{ row }">
          <el-link type="primary" :disabled="!!downloading" @click="download(row)">
            {{ row.resume_name }}
          </el-link>
        </template>
      </EspTable>
    </div>
      </el-tab-pane>
      <el-tab-pane :label="$t('talentPool.aiSearch')" name="search">
    <el-card class="search-panel">
      <el-alert v-if="!searchEnabled" :title="$t('talentPool.searchUnavailable')" type="info" :closable="false" show-icon />
      <el-radio-group v-model="searchMode" :disabled="searchBusy">
        <el-radio-button label="text">{{ $t('talentPool.freeTextMode') }}</el-radio-button>
        <el-radio-button label="job">{{ $t('talentPool.openJobMode') }}</el-radio-button>
      </el-radio-group>
      <el-input v-if="searchMode === 'text'" v-model="query" class="criteria-input"
        type="textarea" :rows="4" maxlength="2048" show-word-limit
        :placeholder="$t('talentPool.queryPlaceholder')" :disabled="!searchEnabled || searchBusy" />
      <el-select v-else v-model="selectedJob" class="job-select" clearable filterable
        :loading="jobsLoading" :placeholder="$t('talentPool.jobPlaceholder')"
        :disabled="!searchEnabled || searchBusy">
        <el-option v-for="job in openJobs" :key="job.id" :label="job.title" :value="job.id" />
      </el-select>
      <el-alert v-if="queryTooLong" class="load-error" :title="$t('talentPool.queryTooLong')" type="warning" :closable="false" />
      <div class="search-actions">
        <el-button type="primary" :loading="searchBusy" :disabled="!canSearch" @click="submitSearch">
          {{ $t('talentPool.search') }}
        </el-button>
        <el-button v-if="searchError && searchId" :disabled="!searchEnabled" @click="resumePolling">
          {{ $t('talentPool.retry') }}
        </el-button>
      </div>
      <el-alert v-if="jobsError" class="load-error" :title="$t('talentPool.jobsError')" type="error" :closable="false" show-icon>
        <el-button size="small" @click="loadOpenJobs">{{ $t('talentPool.retry') }}</el-button>
      </el-alert>
      <el-alert v-if="searchError" class="load-error" :title="$t('talentPool.searchError')" type="error" :closable="false" show-icon />
      <el-alert v-if="searchNotFound" class="load-error" :title="$t('talentPool.searchNotFound')" type="warning" :closable="false" show-icon />
      <template v-if="searchStatus && searchBusy">
        <div class="stage-label">{{ $t(stageTranslation(searchStatus.stage)) }}</div>
        <el-progress :percentage="stagePercent(searchStatus.stage)" :status="undefined" />
      </template>
      <el-alert v-if="searchStatus?.status === 'FAILED'" class="load-error"
        :title="$t(failureTranslation(searchStatus.failure))" type="warning" :closable="false" show-icon />
      <template v-if="searchStatus?.status === 'SUCCEEDED'">
        <p class="suggestion-note">{{ $t('talentPool.suggestionNote') }}</p>
        <EspTable :columns="searchColumns" :request-api="loadSearchResults" :pagination="false"
          :is-set-col="false" :is-custom-header="true" :show-search="false" row-key="id">
          <template #cv_title="{ row }">{{ row.cv_title || '-' }}</template>
          <template #resume_name="{ row }">
            <el-link type="primary" :disabled="!!downloading" @click="download(row)">
              {{ row.resume_name }}
            </el-link>
          </template>
        </EspTable>
      </template>
    </el-card>
      </el-tab-pane>
    </el-tabs>
  </EspMain>
</template>

<script setup lang="ts">
import { saveAs } from 'file-saver'
import EspTable from '@/components/EspTable/index.vue'
import {
  getTalentPoolCandidates, getTalentPoolOpenJobs, getTalentPoolResume, getTalentPoolSearch,
  isTalentPoolSearchNotFound, submitTalentPoolSearch
} from '@/api/modules/talentPool'
import type { TalentPoolCandidate, TalentPoolJob, TalentPoolSearchView } from '@/api/modules/talentPool'
import { talentPoolSearchEnabled as searchEnabled } from '@/config/talentPool'
import { useLocale } from '@/hooks/useLocale'
import { parseTalentPoolPage, parseTalentPoolSearch, searchReason } from './directory'

const { $t } = useLocale()
const activeTab = ref<'directory' | 'search'>('search')
const candidateTable = ref<InstanceType<typeof EspTable>>()
const loading = ref(false)
const loadError = ref(false)
const downloading = ref('')
const searchMode = ref<'text' | 'job'>('text')
const query = ref('')
const selectedJob = ref('')
const openJobs = ref<TalentPoolJob[]>([])
const jobsLoading = ref(false)
const jobsError = ref(false)
const searchStatus = ref<TalentPoolSearchView | null>(null)
const searchId = ref('')
const searchError = ref(false)
const searchNotFound = ref(false)
let requestId = 0
let disposed = false
let pollTimer: ReturnType<typeof setTimeout> | undefined
const searchBusy = computed(() => searchStatus.value?.status === 'QUEUED' || searchStatus.value?.status === 'RUNNING')
const queryTooLong = computed(() => new TextEncoder().encode(query.value.trim()).length > 2048)
const canSearch = computed(() => searchEnabled && !searchBusy.value && (searchMode.value === 'text'
  ? !!query.value.trim() && !queryTooLong.value
  : !!selectedJob.value))

const candidateColumns = computed<(Table.ColumnProps & { prop: keyof TalentPoolCandidate; label: string })[]>(() => [
  { prop: 'name', label: $t('candidatePipeline.name'), minWidth: 150 },
  { prop: 'email', label: $t('candidatePipeline.email'), minWidth: 170 },
  { prop: 'phone', label: $t('candidateDirectory.phone'), minWidth: 170 },
  { prop: 'current_location', label: $t('candidateDirectory.location'), minWidth: 160 },
  { prop: 'ai_evaluation', label: $t('talentPool.aiEvaluation'), minWidth: 160 },
  { prop: 'cv_title', label: $t('talentPool.cvTitle'), minWidth: 180 },
  { prop: 'resume_name', label: $t('candidateDirectory.cv'), minWidth: 160, filter: false, sortable: false }
])
const searchColumns = computed<Table.ColumnProps[]>(() => [
  ...candidateColumns.value.filter(column => column.prop !== 'ai_evaluation')
    .map(column => ({ ...column, filter: false, sortable: false })),
  { prop: 'reason', label: $t('talentPool.reason'), minWidth: 300, filter: false, sortable: false }
])
const searchResultRows = computed(() => searchStatus.value?.results.map(result => ({
  ...result.candidate,
  reason: searchReason(result.explanation)
})) ?? [])

const loadCandidates = async (params: Record<string, unknown>) => {
  const id = ++requestId
  const requestedPage = params.page_num
  const requestedSize = params.page_size
  if (!Number.isSafeInteger(requestedPage) || !Number.isSafeInteger(requestedSize)
      || (requestedPage as number) < 1 || (requestedSize as number) < 1) {
    loadError.value = true
    throw new Error('Invalid talent pool pagination request')
  }
  loading.value = true
  loadError.value = false
  try {
    const filters = Object.fromEntries(Object.entries(params).filter(([key]) =>
      ['name', 'email', 'phone', 'current_location', 'ai_evaluation', 'cv_title', 'order_by', 'order'].includes(key)))
    const response = await getTalentPoolCandidates(requestedPage as number, requestedSize as number, filters)
    if (!response.success) throw new Error('Invalid talent pool response')
    const result = parseTalentPoolPage(response.result, requestedPage as number, requestedSize as number)
    if (disposed || id !== requestId) throw new Error('Superseded talent pool request')
    return {
      result: {
        page_num: requestedPage,
        page_size: requestedSize,
        total_count: result.total,
        data_list: result.candidates
      }
    }
  } catch (error) {
    if (!disposed && id === requestId) loadError.value = true
    throw error
  } finally {
    if (!disposed && id === requestId) loading.value = false
  }
}

const loadSearchResults = async () => ({ result: searchResultRows.value })
const retryLoad = () => candidateTable.value?.refresh()

const download = async (row: TalentPoolCandidate) => {
  if (downloading.value) return
  downloading.value = row.id
  try {
    const response = await getTalentPoolResume(row.id)
    if (!(response instanceof Blob) || response.type !== 'application/octet-stream') {
      throw new Error('Invalid resume response')
    }
    if (!disposed) saveAs(response, row.resume_name)
  } catch {
    if (!disposed) ElMessage.error($t('candidatePipeline.resumeError'))
  } finally {
    if (!disposed) downloading.value = ''
  }
}

const stageOrder = ['VERIFYING_SOURCES', 'RETRIEVING_AND_RERANKING', 'VALIDATING_SHORTLIST',
  'ASSESSING', 'VALIDATING_RESULTS']
const stageTranslation = (stage: string | null) => {
  const key = stageOrder.includes(stage || '') ? stage : 'VERIFYING_SOURCES'
  return `talentPool.stage.${key}`
}
const stagePercent = (stage: string | null) => {
  const index = stageOrder.indexOf(stage || '')
  return index < 0 ? 5 : Math.min(95, Math.round((index + 1) * 100 / stageOrder.length))
}
const failureTranslation = (failure: string | null) => {
  const allowed = ['PIPELINE_ERROR', 'SERVICE_UNAVAILABLE', 'REJECTED', 'CANCELLED', 'INTERRUPTED', 'STALE_SOURCE', 'JOB_UNAVAILABLE']
  return `talentPool.failure.${allowed.includes(failure || '') ? failure : 'PIPELINE_ERROR'}`
}

const loadOpenJobs = async () => {
  jobsLoading.value = true
  jobsError.value = false
  try {
    const response = await getTalentPoolOpenJobs()
    if (!response.success || !Array.isArray(response.result) || response.result.some(job =>
      typeof job.id !== 'string' || !job.id.trim() || typeof job.title !== 'string')) {
      throw new Error('Invalid open jobs response')
    }
    if (!disposed) openJobs.value = response.result
  } catch {
    if (!disposed) jobsError.value = true
  } finally {
    if (!disposed) jobsLoading.value = false
  }
}

const schedulePoll = (id: string) => {
  if (pollTimer) clearTimeout(pollTimer)
  pollTimer = setTimeout(() => { void pollSearch(id) }, 1500)
}

const pollSearch = async (id: string) => {
  if (disposed || !id) return
  searchError.value = false
  searchNotFound.value = false
  try {
    const response = await getTalentPoolSearch(id)
    if (!response.success) throw new Error('Talent Pool search request failed')
    const result = parseTalentPoolSearch(response.result)
    if (disposed || id !== searchId.value) return
    searchStatus.value = result
    if (result.status === 'QUEUED' || result.status === 'RUNNING') {
      schedulePoll(id)
    }
  } catch (error) {
    if (!disposed && id === searchId.value) {
      if (isTalentPoolSearchNotFound(error)) {
        searchId.value = ''
        searchStatus.value = null
        storeSearchId('')
        searchNotFound.value = true
      } else {
        searchError.value = true
      }
    }
  }
}

const resumePolling = () => {
  if (searchId.value) void pollSearch(searchId.value)
}

const storeSearchId = (id: string) => {
  try {
    if (id) sessionStorage.setItem('ats.talentPoolSearchId', id)
    else sessionStorage.removeItem('ats.talentPoolSearchId')
  } catch {
    // Search status remains usable when browser storage is unavailable.
  }
}

const submitSearch = async () => {
  if (!searchEnabled || !canSearch.value) return
  if (pollTimer) clearTimeout(pollTimer)
  searchError.value = false
  searchNotFound.value = false
  searchStatus.value = null
  searchId.value = ''
  storeSearchId('')
  try {
    const request = searchMode.value === 'text'
      ? { query: query.value.trim() } : { job_id: selectedJob.value }
    const response = await submitTalentPoolSearch(request)
    if (!response.success || !response.result
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(response.result.id)) {
      throw new Error('Invalid talent pool search submission')
    }
    searchId.value = response.result.id
    searchStatus.value = {
      job_id: searchMode.value === 'job' ? selectedJob.value : null,
      status: 'QUEUED', stage: null, failure: null, results: []
    }
    storeSearchId(searchId.value)
    schedulePoll(searchId.value)
  } catch {
    searchError.value = true
  }
}

onMounted(() => {
  if (searchEnabled) {
    void loadOpenJobs()
    let existing = ''
    try { existing = sessionStorage.getItem('ats.talentPoolSearchId') || '' } catch { /* Storage is optional. */ }
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(existing)) {
      searchId.value = existing
      void pollSearch(existing)
    } else {
      storeSearchId('')
    }
  }
})
onBeforeUnmount(() => {
  disposed = true
  requestId++
  if (pollTimer) clearTimeout(pollTimer)
})
</script>

<style lang="less" scoped>
.directory, .load-error { margin-top: 16px; }
.search-panel { margin-top: 16px; flex-shrink: 0; }
.criteria-input, .job-select { display: block; margin-top: 16px; width: min(100%, 720px); }
.search-actions { display: flex; gap: 8px; margin-top: 12px; }
.stage-label { margin-top: 16px; color: var(--el-text-color-secondary); }
.suggestion-note { margin: 18px 0 0; color: var(--el-text-color-secondary); }
.ats-tabs :deep(.el-tabs__item) { font-size: 12px; font-weight: 600; }
</style>
