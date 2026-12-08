<template>
  <EspMain :title="$t('candidatePipeline.evaluations')">
    <template #right>
      <el-button :loading="exporting" :disabled="!tables.length || !hasLoaded || pendingRequests > 0" @click="exportEvaluations">{{ $t('candidatePipeline.export') }}</el-button>
    </template>
    <el-tabs v-model="activeTab" class="ats-tabs">
      <el-tab-pane v-for="tab in tabs" :key="tab.name" :name="tab.name" :label="$t(tab.label)">
        <EspTable v-if="activeTab === tab.name" :key="tab.name" ref="tables" :columns="columns" :request-api="loadEvaluations"
          :is-front-pagination="false" :is-set-col="false" :is-custom-header="true" horizontal-overflow-tooltip>
          <template #name="{ row }">
            <router-link v-if="row.id && row.job_id" class="candidate-name-link" :to="{ name: ROUTER_CANDIDATE_DETAIL,
              params: { boardPath: route.params.boardPath, jobId: row.job_id, candidateId: row.id },
              query: { from: 'evaluations' }, state: { candidateEvaluationTab: true, returnToTab: { path: route.path, tab: activeTab } } }">
              {{ row.name }}
            </router-link>
          </template>
          <template #interviewer_names="{ row }">
            <template v-if="row.interviewers.length">
              {{ row.interviewers[0] }}
              <el-tooltip v-if="row.interviewers.length > 1" :content="row.interviewers.slice(1).join(', ')" placement="top">
                <span class="additional-interviewers" tabindex="0">+{{ row.interviewers.length - 1 }}</span>
              </el-tooltip>
            </template>
            <span v-else>-</span>
          </template>
          <template #evaluation_decision="{ row }">
            <span v-if="row.decision !== null" class="decision-tag" :style="{ backgroundColor: evaluationResultColor(row.decision) }">{{ row.evaluation_decision }}</span>
            <span v-else-if="activeTab === 'active' && row.evaluations_completed && row.evaluation_decision_pending" class="decision-tag pending-decision-tag">{{ row.evaluation_decision }}</span>
            <span v-else>{{ row.evaluation_decision }}</span>
          </template>
          <template #resume_name="{ row }">
            <el-link type="primary" :disabled="!!downloading" @click="download(row)">{{ row.resume_name }}</el-link>
          </template>
          <template #job_title="{ row }">
            <span>{{ row.job_title }}</span>
            <span class="status-dot" :class="statusColors[row.job_status]" :aria-label="$t(statusKeys[row.job_status])" role="img"></span>
          </template>
          <template #rejected_stage="{ row }">
            <span v-if="row.closed_at_stage_name" class="rejected-stage"
              :style="{ backgroundColor: candidateStageColors[row.closed_at_stage_type as PipelineStageType] }">{{ row.closed_at_stage_name }}</span>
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
import { getCandidateResume, getEvaluationDirectory } from '@/api/modules/candidatePipeline'
import type { EvaluationDirectoryItem, PipelineStageType } from '@/api/modules/candidatePipeline'
import EspTable from '@/components/EspTable/index.vue'
import { candidateStageColors, filterDirectoryRows } from '@/views/candidates/directory'
import { createDirectoryWorkbook } from '@/views/candidates/export'
import { evaluationEnumKey, evaluationResultColor, evaluationScheduleValues } from '@/views/jobPosition/evaluationProgress'

type EvaluationTab = 'active' | 'onboarded' | 'closed'
type EvaluationRow = EvaluationDirectoryItem & {
  name: string
  applied_on: string
  interviewer_names: string
  evaluation_status: string
  evaluation_decision: string
  evaluation_schedule: string
  evaluation_location_type: string
  evaluation_duration: string
  job_status_label: string
  rejected_stage: string
  rejection_reason: string
  potential_future_hire: string
}

const { $t, currentLocale } = useLocale()
const route = useRoute()
const tables = ref<InstanceType<typeof EspTable>[]>([])
const downloading = ref('')
const exporting = ref(false)
const pendingRequests = ref(0)
const hasLoaded = ref(false)
const tabs: { name: EvaluationTab; label: string }[] = [
  { name: 'active', label: 'projectStatusEnum.active' },
  { name: 'onboarded', label: 'candidateDirectory.onboarded' },
  { name: 'closed', label: 'candidateDirectory.closed' }
]
const activeTab = usePersistentTab<EvaluationTab>('active', () => tabs.map(tab => tab.name))
const statusKeys = ['jobStatusEnum.draft', 'jobStatusEnum.open', 'jobStatusEnum.closed']
const statusColors = ['warning', 'success', 'default']
const columns = computed<(Table.ColumnProps & { prop: keyof EvaluationRow; label: string })[]>(() => [
  { prop: 'name', label: $t('candidatePipeline.name'), minWidth: 150 },
  { prop: 'email', label: $t('candidatePipeline.email'), minWidth: 190 },
  { prop: 'round_name', label: $t('candidatePipeline.evaluationRound'), minWidth: 145 },
  { prop: 'interviewer_names', label: $t('candidatePipeline.interviewer'), minWidth: 160, hideTooltip: true },
  { prop: 'evaluation_status', label: $t('candidatePipeline.evaluationStatus'), minWidth: 160 },
  { prop: 'evaluation_decision', label: $t('candidatePipeline.evaluationDecision'), minWidth: 160 },
  { prop: 'evaluation_schedule', label: $t('candidatePipeline.evaluationSchedule'), minWidth: 190 },
  { prop: 'evaluation_location_type', label: $t('candidatePipeline.evaluationLocationType'), minWidth: 180 },
  { prop: 'evaluation_duration', label: $t('candidatePipeline.evaluationDuration'), minWidth: 160, filter: false },
  { prop: 'phone', label: $t('candidateDirectory.phone'), minWidth: 170 },
  { prop: 'current_location', label: $t('candidateDirectory.location'), minWidth: 160 },
  { prop: 'resume_name', label: $t('candidateDirectory.cv'), minWidth: 160, class: 'candidate-cv-column', filter: false, sortable: false },
  { prop: 'job_title', label: $t('candidateDirectory.appliedFor'), minWidth: 200 },
  { prop: 'job_status_label', label: $t('candidateDirectory.jobStatus'), minWidth: 110 },
  { prop: 'job_department', label: $t('candidateDirectory.jobDepartment'), minWidth: 180 },
  { prop: 'applied_on', label: $t('candidatePipeline.appliedOnColumn'), minWidth: 130 },
  ...(activeTab.value === 'closed' ? [
    { prop: 'rejected_stage' as const, label: $t('candidatePipeline.rejectedStage'), minWidth: 160 },
    { prop: 'rejection_reason' as const, label: $t('candidateDirectory.rejectionReason'), minWidth: 200 },
    { prop: 'potential_future_hire' as const, label: $t('candidateDirectory.potentialFutureHire'), minWidth: 160 }
  ] : [])
])
const searchable: (keyof EvaluationRow)[] = ['name', 'email', 'applied_on', 'round_name', 'interviewer_names',
  'evaluation_status', 'evaluation_decision', 'evaluation_schedule', 'evaluation_location_type',
  'phone', 'current_location', 'job_title', 'job_status_label', 'job_department',
  'rejected_stage', 'rejection_reason', 'potential_future_hire']

let evaluations: Promise<EvaluationDirectoryItem[]> | undefined
const loadEvaluations = async (params: Record<string, unknown>) => {
  const tab = activeTab.value
  pendingRequests.value++
  try {
    if (!evaluations) {
      evaluations = getEvaluationDirectory().then(response => {
        if (!response.success || !Array.isArray(response.result) || response.result.some(item =>
          typeof item.id !== 'string' || !item.id.trim() || typeof item.job_id !== 'string' || !item.job_id.trim()
          || !Array.isArray(item.interviewers) || item.interviewers.some(name => typeof name !== 'string')
          || typeof item.closed !== 'boolean' || typeof item.onboarded !== 'boolean'
          || (item.closed_at_stage_name !== null && typeof item.closed_at_stage_name !== 'string')
          || (item.closed_at_stage_type !== null && !Object.hasOwn(candidateStageColors, item.closed_at_stage_type))
          || (item.closed_reason !== null && typeof item.closed_reason !== 'string')
          || (item.consider_for_other_openings !== null && typeof item.consider_for_other_openings !== 'boolean')
          || (item.status_name !== null && typeof item.status_name !== 'string')
          || (item.decision !== null && item.decision !== 0 && item.decision !== 1)
          || typeof item.evaluations_completed !== 'boolean' || typeof item.evaluation_decision_pending !== 'boolean'
          || (item.scheduled_at !== null && (typeof item.scheduled_at !== 'string' || !moment(item.scheduled_at).isValid()))
          || (item.location_type !== null && item.location_type !== 'ONLINE' && item.location_type !== 'ONSITE')
          || (item.duration_minutes !== null && (!Number.isInteger(item.duration_minutes) || item.duration_minutes < 1))
          || typeof item.created_at !== 'string' || !moment(item.created_at).isValid()
          || !Number.isInteger(item.job_status) || !statusKeys[item.job_status])) {
          throw new Error('Invalid evaluation directory response')
        }
        return response.result
      }).catch(error => {
        evaluations = undefined
        hasLoaded.value = false
        console.error('Failed to load evaluations', error)
        ElMessage.error($t('evaluationDirectory.loadError'))
        throw error
      })
    }
    const rows: EvaluationRow[] = (await evaluations).filter(item => tab === 'closed' ? item.closed
      : tab === 'onboarded' ? item.onboarded : !item.closed && !item.onboarded)
      .map(item => ({
        ...item,
        name: `${item.preferred_name || item.first_name} ${item.last_name}`,
        applied_on: moment(item.created_at).format(DATE_FORMAT),
        round_name: item.round_name || '-',
        interviewer_names: item.interviewers.length ? item.interviewers.join(', ') : '-',
        evaluation_status: item.status_name ? $t(evaluationEnumKey(item.status_name)) : '-',
        evaluation_decision: item.decision !== null ? $t(item.decision === 0 ? 'candidatePipeline.hire' : 'candidatePipeline.noHire')
          : tab === 'active' && item.evaluations_completed && item.evaluation_decision_pending ? $t('candidatePipeline.pending') : '-',
        ...evaluationScheduleValues(item, $t),
        job_status_label: $t(statusKeys[item.job_status]),
        job_department: item.job_department || '-',
        rejected_stage: item.closed_at_stage_name || '-',
        rejection_reason: item.closed_reason || '-',
        potential_future_hire: item.consider_for_other_openings == null ? '-' :
          $t(item.consider_for_other_openings ? 'candidatePipeline.yes' : 'candidatePipeline.no')
      }))
    const result = filterDirectoryRows(rows, params, searchable, {
      evaluation_schedule: row => row.evaluation_schedule && row.scheduled_at ? new Date(row.scheduled_at).getTime() : '',
      evaluation_duration: row => row.evaluation_duration && row.duration_minutes !== null ? row.duration_minutes : ''
    })
    hasLoaded.value = true
    return { result }
  } finally {
    pendingRequests.value--
  }
}
watch(currentLocale, () => tables.value[0]?.changeSearch({}))
const download = async (row: EvaluationRow) => {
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
const exportEvaluations = async () => {
  const table = tables.value[0]
  if (!table || exporting.value || pendingRequests.value || !hasLoaded.value) return
  const rows: EvaluationRow[] = [...table.tableData]
  const headers = columns.value.map(column => ({ key: column.prop, label: column.label }))
  exporting.value = true
  try {
    const tab = tabs.find(item => item.name === activeTab.value)
    if (!tab) throw new Error('Invalid evaluations tab')
    const workbook = createDirectoryWorkbook('Evaluations', headers, rows)
    const bytes = await workbook.xlsx.writeBuffer()
    saveAs(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `Evaluations - ${$t(tab.label)}.xlsx`)
  } catch (error) {
    console.error('Failed to export evaluations', error)
    ElMessage.error($t('evaluationDirectory.exportError'))
  } finally {
    exporting.value = false
  }
}
</script>

<style lang="less" scoped>
@import '../jobPosition/evaluationDecisionTag.less';
.ats-tabs :deep(.el-tabs__header) { margin-bottom: 15px; }
.ats-tabs :deep(.el-tabs__item) { font-size: 12px; font-weight: 600; }
.candidate-name-link { color: var(--el-color-primary); }
.candidate-name-link:hover { text-decoration: underline; }
.ats-tabs :deep(.el-table .candidate-cv-column .cell) { padding-right: 28px; }
.additional-interviewers { cursor: help; color: var(--el-color-primary); }
.status-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-left: 8px; background: var(--color-gray3); }
.status-dot.success { background: var(--el-color-success-light-2); }
.status-dot.warning { background: var(--el-color-warning); }
.rejected-stage { display: inline-block; border-radius: 4px; padding: 3px 8px; }
</style>
