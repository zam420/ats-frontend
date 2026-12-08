<template>
  <EspMain :title="$t('candidateDirectory.title')">
    <template #right>
      <el-button :loading="exporting" :disabled="!candidateTables.length || pendingRequests > 0" @click="exportCandidates">{{ $t('candidatePipeline.export') }}</el-button>
    </template>
    <el-tabs v-model="activeTab" class="ats-tabs">
      <el-tab-pane v-for="tab in tabs" :key="tab.name" :name="tab.name" :label="$t(tab.label)">
        <EspTable v-if="activeTab === tab.name" :key="tab.name" ref="candidateTables" :columns="columns" :request-api="loadCandidates"
          :is-front-pagination="false" :is-set-col="false" :is-custom-header="true" horizontal-overflow-tooltip>
          <template #name="{ row }">
            <router-link v-if="row.id && row.job_id" class="candidate-name-link" :to="{ name: ROUTER_CANDIDATE_DETAIL,
              params: { boardPath: route.params.boardPath, jobId: row.job_id, candidateId: row.id },
              query: { from: 'candidates' }, state: { returnToTab: { path: route.path, tab: activeTab } } }">
              {{ row.name }}
            </router-link>
          </template>
          <template #resume_name="{ row }">
            <el-link type="primary" :disabled="!!downloading" @click="download(row)">
              {{ row.resume_name }}
            </el-link>
          </template>
          <template #job_title="{ row }">
            <span>{{ row.job_title }}</span>
            <span class="status-dot" :class="statusColors[row.job_status]" :aria-label="$t(statusKeys[row.job_status])" role="img"></span>
          </template>
          <template #rejected_stage="{ row }">
            <span v-if="row.closed_at_stage_name" class="rejected-stage"
              :style="{ backgroundColor: stageColors[row.closed_at_stage_type as PipelineStageType] }">{{ row.closed_at_stage_name }}</span>
            <span v-else>-</span>
          </template>
        </EspTable>
      </el-tab-pane>
    </el-tabs>
  </EspMain>
</template>

<script setup lang="ts">
import moment from 'moment'
import { saveAs } from 'file-saver'
import { DATE_FORMAT } from '@/config'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { ROUTER_CANDIDATE_DETAIL } from '@/router/routerName'
import { getCandidateDirectory, getCandidateResume } from '@/api/modules/candidatePipeline'
import EspTable from '@/components/EspTable/index.vue'
import { createCandidateWorkbook } from './export'
import type { CandidateDirectoryItem, PipelineStageType } from '@/api/modules/candidatePipeline'
import { candidateMatchesTab, filterCandidates } from './directory'
import type { CandidateTab, CandidateRow } from './directory'

const { $t, currentLocale } = useLocale()
const route = useRoute()
const downloading = ref('')
const exporting = ref(false)
const pendingRequests = ref(0)
const candidateTables = ref<InstanceType<typeof EspTable>[]>([])
const tabs: { name: CandidateTab; label: string }[] = [
  { name: 'inProgress', label: 'candidateDirectory.inProgress' },
  { name: 'onboarded', label: 'candidateDirectory.onboarded' },
  { name: 'closed', label: 'candidateDirectory.closed' },
  { name: 'future', label: 'candidateDirectory.future' }
]
const activeTab = usePersistentTab<CandidateTab>('inProgress', () => tabs.map(tab => tab.name))
const statusKeys = ['jobStatusEnum.draft', 'jobStatusEnum.open', 'jobStatusEnum.closed']
const statusColors = ['warning', 'success', 'default']
const stageColors: Record<PipelineStageType, string> = {
  APPLIED: '#eff6fe', SCREENING: '#e6f4fd', EVALUATING: '#fcf5ed', OFFER_APPROVAL: '#faeee4',
  OFFERED: '#f2f0fc', HIRED: '#edfafb', ONBOARDED: '#f2f8e9', BACKGROUND_CHECK: '#f9eef1', CUSTOM: '#f2f8e9'
}
const columns = computed<(Table.ColumnProps & { prop: keyof CandidateRow; label: string })[]>(() => [
  { prop: 'name', label: $t('candidatePipeline.name'), minWidth: 150 },
  { prop: 'email', label: $t('candidatePipeline.email'), minWidth: 170 },
  { prop: 'phone', label: $t('candidateDirectory.phone'), minWidth: 170 },
  { prop: 'current_location', label: $t('candidateDirectory.location'), minWidth: 160 },
  { prop: 'resume_name', label: $t('candidateDirectory.cv'), minWidth: 160, class: 'candidate-cv-column', filter: false, sortable: false },
  { prop: 'job_title', label: $t('candidateDirectory.appliedFor'), minWidth: 200 },
  { prop: 'job_status_label', label: $t('candidateDirectory.jobStatus'), minWidth: 110 },
  { prop: 'job_department', label: $t('candidateDirectory.jobDepartment'), minWidth: 180 },
  { prop: 'applied_on', label: $t('candidatePipeline.appliedOnColumn'), minWidth: 130 },
  ...(activeTab.value === 'inProgress' ? [{ prop: 'application_stage' as const, label: $t('candidateDirectory.stage'), minWidth: 160 }] : []),
  ...(['closed', 'future'].includes(activeTab.value) ? [
    { prop: 'rejected_stage' as const, label: $t('candidatePipeline.rejectedStage'), minWidth: 160 },
    { prop: 'potential_future_hire' as const, label: $t('candidatePipeline.considerOtherOpenings'), minWidth: 160 }
  ] : [])
])

let candidates: Promise<CandidateDirectoryItem[]> | undefined
const loadCandidates = async (params: Record<string, unknown>) => {
  const tab = activeTab.value
  pendingRequests.value++
  try {
    if (!candidates) {
      candidates = getCandidateDirectory().then(response => {
        if (!response.success || !Array.isArray(response.result) || response.result.some(candidate =>
          typeof candidate.id !== 'string' || !candidate.id.trim()
          || typeof candidate.job_id !== 'string' || !candidate.job_id.trim())) {
          throw new Error('Invalid candidates response: missing candidate or job ID')
        }
        return response.result
      }).catch(error => {
        candidates = undefined
        console.error('Failed to load candidates', error)
        ElMessage.error($t('candidateDirectory.loadError'))
        throw error
      })
    }
    const rows: CandidateRow[] = (await candidates).filter(candidate => candidateMatchesTab(candidate, tab))
      .map(candidate => ({
        ...candidate,
        job_status_label: $t(statusKeys[candidate.job_status]),
        job_department: candidate.job_department || '-',
        applied_on: moment(candidate.created_at).format(DATE_FORMAT),
        application_stage: candidate.stage_name || '-',
        rejected_stage: candidate.closed_at_stage_name || '-',
        potential_future_hire: candidate.consider_for_other_openings == null ? '-' :
          $t(candidate.consider_for_other_openings ? 'candidatePipeline.yes' : 'candidatePipeline.no')
      }))
    return { result: filterCandidates(rows, params) }
  } finally {
    pendingRequests.value--
  }
}
watch(currentLocale, () => candidateTables.value[0]?.changeSearch({}))
const download = async (row: CandidateRow) => {
  if (downloading.value) return
  downloading.value = row.id
  try {
    const response = await getCandidateResume(row.id)
    if (!(response instanceof Blob) || response.type !== 'application/octet-stream') throw new Error('Invalid resume response')
    saveAs(response, row.resume_name)
  } catch (error) {
    console.error('Failed to download resume', error)
    ElMessage.error($t('candidatePipeline.resumeError'))
  } finally {
    downloading.value = ''
  }
}
const exportCandidates = async () => {
  const table = candidateTables.value[0]
  if (!table || exporting.value || pendingRequests.value) return
  const rows: CandidateRow[] = [...table.tableData]
  const headers = columns.value.map(column => ({ key: column.prop, label: column.label }))
  exporting.value = true
  try {
    const tab = tabs.find(item => item.name === activeTab.value)
    if (!tab) throw new Error('Invalid candidates tab')
    const workbook = createCandidateWorkbook(headers, rows, status => $t(statusKeys[status]))
    const bytes = await workbook.xlsx.writeBuffer()
    saveAs(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `Candidates - ${$t(tab.label)}.xlsx`)
  } catch (error) {
    console.error('Failed to export candidates', error)
    ElMessage.error($t('candidateDirectory.exportError'))
  } finally {
    exporting.value = false
  }
}
</script>

<style lang="less" scoped>
.ats-tabs :deep(.el-tabs__header) { margin-bottom: 15px; }
.ats-tabs :deep(.el-tabs__item) { font-size: 12px; font-weight: 600; }
.candidate-name-link { color: var(--el-color-primary); }
.candidate-name-link:hover { text-decoration: underline; }
.ats-tabs :deep(.el-table .candidate-cv-column .cell) { padding-right: 28px; }
.status-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-left: 8px; background: var(--color-gray3); }
.status-dot.success { background: var(--el-color-success-light-2); }
.status-dot.warning { background: var(--el-color-warning); }
.rejected-stage { display: inline-block; border-radius: 4px; padding: 3px 8px; }
</style>
