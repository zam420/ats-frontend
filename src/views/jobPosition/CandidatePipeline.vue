<template>
  <main class="pipeline-page">
    <header class="pipeline-header">
      <div>
        <h1>{{ $t('candidatePipeline.title') }}</h1>
        <el-dropdown v-if="board" :disabled="moving || rejectSubmitting || !jobs.length"         trigger="hover" @command="selectJob"         @visible-change="onJobMenu">                  <button class="job-switcher job-subtitle" type="button">{{ board.job_title }} <el-icon><ArrowUp v-if="jobMenuOpen" /><ArrowDown v-else /></el-icon></button>
          <template #dropdown>
            <el-input v-model="jobSearch" class="dropdown-search" size="small" clearable :placeholder="$t('button.search')" @keydown.stop />
            <el-dropdown-menu>
              <el-dropdown-item v-for="job in filteredJobs" :key="job.id" :command="job.id" :class="{ 'is-current-option': job.id === jobId }">{{ job.title }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
      <div class="actions">
        <el-button v-if="!fromSidebar" :disabled="moving || rejectSubmitting" @click="router.push(`/${ROUTER_JOB_POSITION}`)">{{ $t('button.back') }}</el-button>
        <el-button>{{ $t('candidatePipeline.export') }}</el-button>
        <el-button type="primary">{{ $t('candidatePipeline.addCandidate') }}</el-button>
      </div>
    </header>
    <p v-if="jobsLoaded && !jobs.length && !jobId" class="empty">{{ $t('candidatePipeline.noJobs') }}</p>
    <el-tabs v-if="board" v-model="activeTab" class="ats-tabs">
      <el-tab-pane name="pipeline" :label="$t('candidatePipeline.pipelineTab', { count: board.pipeline_count })">
    <div class="board">
      <section v-for="(stage, index) in board.stages" :key="stage.id" class="stage"
        :style="{ backgroundColor: stageColors[stage.stage_type].background }"
        @dragover="dragOver($event, index)" @drop="drop($event, index)">
        <div class="stage-header" :style="{ backgroundColor: stageColors[stage.stage_type].header }"><h2>{{ stage.name }} <span class="count">{{ stage.candidates.length }}</span></h2></div>
        
        <div class="candidates-container">
          <p v-if="!stage.candidates.length" class="empty">{{ $t('candidatePipeline.empty') }}</p>
          <article v-for="candidate in stage.candidates" :key="candidate.id" class="candidate"
            role="link" tabindex="0" @click="openCandidate(candidate.id, stage.stage_type)" @keydown.enter.prevent="openCandidate(candidate.id, stage.stage_type)"
            :draggable="!moving && index < board.stages.length - 1"
            @dragstart="dragStart($event, candidate.id, index)" @dragend="dragging = null">
            <div class="candidate-heading">
              <strong>{{ displayName(candidate) }}</strong>
              <div class="candidate-side">
              <el-dropdown trigger="hover" :disabled="moving || rejectSubmitting" @click.stop @keydown.stop @command="handleCandidateAction($event, candidate, index, stage.id)">
                <button type="button" class="candidate-actions" :aria-label="$t('candidatePipeline.actions')" draggable="false">
                  <el-icon><MoreFilled /></el-icon>
                </button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="move" :disabled="index === board.stages.length - 1">
                      {{ $t('candidatePipeline.move') }}
                    </el-dropdown-item>
                    <el-dropdown-item command="reject">{{ $t('candidatePipeline.reject') }}</el-dropdown-item>
                    <el-dropdown-item v-if="closureAction(stage, board.stages) === 'cancelOffer'" command="cancelOffer">
                      {{ $t('candidatePipeline.cancelOfferAction') }}
                    </el-dropdown-item>
                    <el-dropdown-item v-if="closureAction(stage, board.stages) === 'notJoining'" command="notJoining">
                      {{ $t('candidatePipeline.notJoiningAction') }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              </div>
            </div>
            <div class="candidate-meta">
              <div class="candidate-meta-details">
                <div class="candidate-detail"><el-icon><Clock /></el-icon><span>{{ applicationAge(candidate.created_at) }}</span></div>
                <div class="candidate-detail"><el-icon><Location /></el-icon><span>{{ candidate.current_location }}</span></div>
              </div>
              <div class="candidate-meta-side">
              <el-tooltip v-if="evaluationStageIndex >= 0 && index >= evaluationStageIndex && candidate.evaluation" placement="top" :hide-after="10" popper-class="candidate-card-tooltip">
                <template #content>
                  <div v-for="(round, roundIndex) in candidate.evaluation.round_results" :key="roundIndex">
                    {{ round.name }}: {{ round.status === 6 ? $t('candidatePipeline.cancelled') : round.result_name === null ? $t('candidatePipeline.pending') : $t(evaluationEnumKey(round.result_name)) }}
                  </div>
                  <div v-if="!candidate.evaluation.round_results.length">{{ $t('candidatePipeline.noRoundResults') }}</div>
                </template>
                <div class="evaluation-detail evaluation-progress" tabindex="0" @keydown.stop :aria-label="$t('candidatePipeline.roundProgress', { completed: candidate.evaluation.completed_rounds, total: candidate.evaluation.total_rounds })">
                  <!-- <el-progress :stroke-width="6" :percentage="evaluationPercentage(candidate.evaluation)" :color="evaluationColor(candidate.evaluation)">
                    <span>{{ candidate.evaluation.completed_rounds }}/{{ candidate.evaluation.total_rounds }}</span>
                  </el-progress> -->
                  <el-progress type="circle" :width="34" :stroke-width="4" :percentage="evaluationPercentage(candidate.evaluation)" :color="evaluationColor(candidate.evaluation)">
                    <span>{{ candidate.evaluation.completed_rounds }}/{{ candidate.evaluation.total_rounds }}</span>
                  </el-progress>
                </div>
              </el-tooltip>
              <el-tooltip v-if="candidate.ai_evaluation === 1 || candidate.ai_evaluation === 4"
                :content="(candidate.ai_evaluation === 1 ? $t('candidatePipeline.aiRecommended') : $t('candidatePipeline.aiNotRecommended')) + (candidate.ai_evaluation_reason ? ': ' + candidate.ai_evaluation_reason : '')"
                popper-class="ai-reason-tooltip">
                <el-icon class="ai-icon" :style="{ color: evaluationResultColor(candidate.ai_evaluation === 1 ? 0 : 1) }"
                  role="img" :aria-label="candidate.ai_evaluation === 1 ? $t('candidatePipeline.aiRecommended') : $t('candidatePipeline.aiNotRecommended')">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path v-if="candidate.ai_evaluation === 1" d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z" />
                    <path v-else d="M15 3H6c-.83 0-1.54.5-1.84 1.22l-3.02 7.05c-.09.23-.14.47-.14.73v2c0 1.1.9 2 2 2h6.31l-.95 4.57-.03.32c0 .41.17.79.44 1.06L9.83 23l6.59-6.59c.36-.36.58-.86.58-1.41V5c0-1.1-.9-2-2-2zm4 0v12h4V3h-4z" />
                  </svg>
                </el-icon>
              </el-tooltip>
              </div>
            </div>
            <template v-if="stage.stage_type === 'EVALUATING' && candidate.evaluation">
              <el-tooltip v-if="candidate.evaluation.current_round_name" placement="top" :hide-after="10" popper-class="candidate-card-tooltip">
                <template #content>
                  <div>{{ $t('candidatePipeline.currentRoundStatus', { status: $t(evaluationEnumKey(candidate.evaluation.current_status_name)) }) }}</div>
                  <div v-if="candidate.evaluation.current_status !== 5 && candidate.evaluation.current_status !== 6">
                    {{ $t('candidatePipeline.currentOwner', { owner: candidate.evaluation.current_owners.join(', ') || $t('candidatePipeline.noCurrentOwner') }) }}
                  </div>
                </template>
                <div class="candidate-detail" tabindex="0" @keydown.stop>
                  <el-icon><component :is="evaluationStatusIcons[candidate.evaluation.current_status]" /></el-icon>
                  <span>{{ candidate.evaluation.current_round_name }}</span>
                </div>
              </el-tooltip>
            </template>
            <div v-else-if="stage.stage_type === 'EVALUATING'" class="evaluation-detail">{{ $t('candidatePipeline.noEvaluations') }}</div>
            <div v-if="evaluationStageIndex >= 0 && index >= evaluationStageIndex && candidate.evaluation && (candidate.evaluation.decision !== null || (stage.stage_type === 'EVALUATING' && candidate.evaluation.evaluations_completed && candidate.evaluation.evaluation_decision_pending))" class="evaluation-detail">
              <span class="overall-result-label">{{ $t('candidatePipeline.hiringDecision') }}:</span>
              <span v-if="candidate.evaluation.decision !== null" class="decision-tag" :style="{ backgroundColor: evaluationResultColor(candidate.evaluation.decision) }">{{ $t(candidate.evaluation.decision === 0 ? 'candidatePipeline.hire' : 'candidatePipeline.noHire') }}</span>
              <el-tooltip v-else :content="candidate.evaluation.evaluation_decision_pending_on_user_name || $t('candidatePipeline.noCurrentOwner')" placement="top" :hide-after="10" popper-class="candidate-card-tooltip">
                <span class="decision-tag pending-decision-tag" tabindex="0" @keydown.stop>{{ $t('candidatePipeline.pending') }}</span>
              </el-tooltip>
            </div>
          </article>
        </div>
      </section>
    </div>
      </el-tab-pane>
      <el-tab-pane name="rejected" :label="$t('candidatePipeline.rejectedTab', { count: board.rejected_candidates.length })">
        <EspTable :key="loadVersion" :columns="rejectedColumns" :request-api="loadRejectedCandidates" :is-front-pagination="true"
          :is-set-col="false" :is-custom-header="true">
          <template #first_name="{ row }">
            <router-link v-if="row.id" class="candidate-name-link" :to="candidateLink(row.id)">{{ displayName(row) }}</router-link>
          </template>
          <template #closed_at_stage_name="{ row }">
            <span v-if="row.closed_at_stage_name" class="rejected-stage"
              :style="{ backgroundColor: rejectedStageColor(row) }">{{ row.closed_at_stage_name }}</span>
            <span v-else>-</span>
          </template>
          <template #created_at="{ row }">{{ formatDate(row.created_at) }}</template>
          <template #closed_at="{ row }">{{ formatDate(row.closed_at) }}</template>
          <template #closed_reason="{ row }">
            <el-tooltip v-if="reasonIsLong(row.closed_reason)" :content="row.closed_reason" placement="top" popper-class="rejection-reason-tooltip">
              <span tabindex="0">{{ displayReason(row.closed_reason) }}</span>
            </el-tooltip>
            <span v-else>{{ displayReason(row.closed_reason) }}</span>
          </template>
        </EspTable>
      </el-tab-pane>
      <el-tab-pane v-for="tab in closedTabs" :key="tab.name" :name="tab.name" :label="$t(tab.label, { count: board[tab.field].length })">
        <EspTable :key="loadVersion" :columns="emptyColumns" :request-api="loadClosedCandidates(tab.field)"
          :is-front-pagination="true" :is-set-col="false" :is-custom-header="true">
          <template #first_name="{ row }">
            <router-link v-if="row.id" class="candidate-name-link" :to="candidateLink(row.id)">{{ displayName(row) }}</router-link>
          </template>
          <template #created_at="{ row }">{{ formatDate(row.created_at) }}</template>
        </EspTable>
      </el-tab-pane>
      <el-tab-pane name="evaluations" :label="$t('candidatePipeline.evaluationsTab', { count: board.evaluations.length })">
        <EspTable :key="loadVersion" :columns="evaluationColumns" :request-api="loadEvaluations" :is-front-pagination="true"
          :is-set-col="false" :is-custom-header="true">
          <template #first_name="{ row }">
            <router-link v-if="row.id" class="candidate-name-link" :to="candidateLink(row.id)">{{ displayName(row) }}</router-link>
          </template>
          <template #created_at="{ row }">{{ formatDate(row.created_at) }}</template>
          <template #round_name="{ row }">{{ row.round_name || '-' }}</template>
          <template #interviewers="{ row }">
            <template v-if="row.interviewers.length">
              {{ row.interviewers[0] }}
              <el-tooltip v-if="row.interviewers.length > 1" :content="row.interviewers.slice(1).join(', ')" placement="top">
                <span class="additional-interviewers" tabindex="0">+{{ row.interviewers.length - 1 }}</span>
              </el-tooltip>
            </template>
            <span v-else>-</span>
          </template>
          <template #status="{ row }">{{ row.status_name ? $t(evaluationEnumKey(row.status_name)) : '-' }}</template>
          <template #decision="{ row }">
            <span v-if="row.decision !== null" class="decision-tag" :style="{ backgroundColor: evaluationResultColor(row.decision) }">{{ $t(row.decision === 0 ? 'candidatePipeline.hire' : 'candidatePipeline.noHire') }}</span>
            <span v-else-if="row.evaluations_completed && row.evaluation_decision_pending" class="decision-tag pending-decision-tag">{{ $t('candidatePipeline.pending') }}</span>
            <span v-else>-</span>
          </template>
          <template #evaluation_schedule="{ row }">{{ evaluationScheduleValues(row, $t).evaluation_schedule }}</template>
          <template #evaluation_location_type="{ row }">{{ evaluationScheduleValues(row, $t).evaluation_location_type }}</template>
          <template #evaluation_duration="{ row }">{{ evaluationScheduleValues(row, $t).evaluation_duration }}</template>
          <template #closed_at_stage_name="{ row }">
            <span v-if="row.closed_at_stage_name" class="rejected-stage"
              :style="{ backgroundColor: rejectedStageColor(row) }">{{ row.closed_at_stage_name }}</span>
            <span v-else>-</span>
          </template>
          <template #closed_reason="{ row }">
            <el-tooltip v-if="reasonIsLong(row.closed_reason)" :content="row.closed_reason" placement="top" popper-class="rejection-reason-tooltip">
              <span tabindex="0">{{ displayReason(row.closed_reason) }}</span>
            </el-tooltip>
            <span v-else>{{ displayReason(row.closed_reason) }}</span>
          </template>
          <template #consider_for_other_openings="{ row }">{{ row.consider_for_other_openings == null ? '-' :
            $t(row.consider_for_other_openings ? 'candidatePipeline.yes' : 'candidatePipeline.no') }}</template>
        </EspTable>
      </el-tab-pane>
    </el-tabs>
    <el-dialog v-model="rejectDialogOpen" :title="$t(closureText[closureKind].title, { name: rejectTarget?.name ?? '' })"
      width="min(500px, 90vw)" :close-on-click-modal="!rejectSubmitting" :close-on-press-escape="!rejectSubmitting"
      :show-close="!rejectSubmitting">
      <el-form label-position="top" @submit.prevent="submitRejection">
        <el-form-item :label="$t(closureText[closureKind].reason)">
          <el-input v-model="rejectionReason" type="textarea" :rows="3" :maxlength="2000" show-word-limit :disabled="rejectSubmitting" />
        </el-form-item>
        <el-form-item :label="$t('candidatePipeline.considerOtherOpenings')">
          <el-radio-group v-model="considerOtherOpenings" :disabled="rejectSubmitting">
            <el-radio :label="true">{{ $t('candidatePipeline.yes') }}</el-radio>
            <el-radio :label="false">{{ $t('candidatePipeline.no') }}</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="rejectSubmitting" @click="rejectDialogOpen = false">{{ $t('button.cancel') }}</el-button>
        <el-button type="primary" :loading="rejectSubmitting" @click="submitRejection">{{ $t(closureKind === 'reject' ? 'candidatePipeline.reject' : 'button.confirm') }}</el-button>
      </template>
    </el-dialog>
  </main>
</template>

<script setup lang="ts">
import { ArrowDown, ArrowUp, Calendar, ChatDotRound, CircleCheck, CircleClose, Clock, Location, MoreFilled, Timer, WarningFilled } from '@element-plus/icons-vue'
import { escape } from 'lodash-es'
import moment from 'moment'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { DATE_FORMAT, OPEN_DIALOG } from '@/config'
import mittBus from '@/utils/mittBus'
import { ROUTER_JOB_POSITION, ROUTER_CANDIDATE_PIPELINE } from '@/router/routerName'
import { getCandidatePipeline, getPipelineJobs, moveCandidate, rejectCandidate, closeCandidate } from '@/api/modules/candidatePipeline'
import type { CandidatePipeline, PipelineCandidate, PipelineJob, PipelineStageType } from '@/api/modules/candidatePipeline'
import { applicationAgeDays } from './candidateApplicationAge'
import { evaluationColor, evaluationPercentage, evaluationEnumKey, evaluationResultColor, evaluationScheduleValues } from './evaluationProgress'
import { pipelineCandidateLink } from './candidateNavigation'
import { closureAction } from './candidateClosureAction'

const route = useRoute()
const router = useRouter()
const { $t } = useLocale()
const emptyColumns = computed<Table.ColumnProps[]>(() => [
  { prop: 'first_name', label: $t('candidatePipeline.name'), minWidth: 140, filter: false, sortable: false },
  { prop: 'email', label: $t('candidatePipeline.email'), minWidth: 190, filter: false, sortable: false },
  { prop: 'created_at', label: $t('candidatePipeline.appliedOnColumn'), minWidth: 115, filter: false, sortable: false }
])
const rejectedColumns = computed<Table.ColumnProps[]>(() => [
  ...emptyColumns.value.slice(0, 2),
  { prop: 'closed_at_stage_name', label: $t('candidatePipeline.rejectedStage'), minWidth: 145, filter: false, sortable: false },
  emptyColumns.value[2],
  { prop: 'closed_at', label: $t('candidatePipeline.rejectedOn'), minWidth: 115, filter: false, sortable: false },
  { prop: 'closed_reason', label: $t('candidatePipeline.reason'), minWidth: 240, filter: false, sortable: false, hideTooltip: true }
])
const evaluationColumns = computed<Table.ColumnProps[]>(() => [
  ...emptyColumns.value,
  { prop: 'round_name', label: $t('candidatePipeline.evaluationRound'), minWidth: 145, filter: false, sortable: false },
  { prop: 'interviewers', label: $t('candidatePipeline.interviewer'), minWidth: 160, filter: false, sortable: false, hideTooltip: true },
  { prop: 'status', label: $t('candidatePipeline.evaluationStatus'), minWidth: 160, filter: false, sortable: false },
  { prop: 'decision', label: $t('candidatePipeline.evaluationDecision'), minWidth: 160, filter: false, sortable: false },
  { prop: 'evaluation_schedule', label: $t('candidatePipeline.evaluationSchedule'), minWidth: 190, filter: false, sortable: false },
  { prop: 'evaluation_location_type', label: $t('candidatePipeline.evaluationLocationType'), minWidth: 180, filter: false, sortable: false },
  { prop: 'evaluation_duration', label: $t('candidatePipeline.evaluationDuration'), minWidth: 160, filter: false, sortable: false },
  { prop: 'closed_at_stage_name', label: $t('candidatePipeline.rejectedStage'), minWidth: 160, filter: false, sortable: false },
  { prop: 'closed_reason', label: $t('candidateDirectory.rejectionReason'), minWidth: 200, filter: false, sortable: false, hideTooltip: true },
  { prop: 'consider_for_other_openings', label: $t('candidateDirectory.potentialFutureHire'), minWidth: 160, filter: false, sortable: false }
])
const closedTabs: { name: string; label: string; field: 'offer_cancelled_candidates' | 'not_joined_candidates' }[] = [
  { name: 'offerCancelled', label: 'candidatePipeline.offerCancelledTab', field: 'offer_cancelled_candidates' },
  { name: 'notJoined', label: 'candidatePipeline.notJoinedTab', field: 'not_joined_candidates' }
]
const stageColors: Record<PipelineStageType, { background: string; header: string }> = {
  APPLIED: { background: '#f8fbfe', header: '#eff6fe' },
  SCREENING: { background: '#f4faff', header: '#e6f4fd' },
  EVALUATING: { background: '#fdfbfa', header: '#fcf5ed' },
  OFFER_APPROVAL: { background: '#fff9f5', header: '#faeee4' },
  OFFERED: { background: '#f9f9fd', header: '#f2f0fc' },
  HIRED: { background: '#f7fcfe', header: '#edfafb' },
  ONBOARDED: { background: '#fbfdf6', header: '#f2f8e9' },

  BACKGROUND_CHECK: { background: '#fdfafa', header: '#f9eef1' },
  CUSTOM: { background: '#fbfdf6', header: '#f2f8e9' }
}
const jobs = ref<PipelineJob[]>([])
const jobsLoaded = ref(false)
const board = ref<CandidatePipeline>()
const evaluationStageIndex = computed(() => board.value?.stages.findIndex(stage => stage.stage_type === 'EVALUATING') ?? -1)
const loadRejectedCandidates = async () => {
  if (!board.value) throw new Error('Candidate pipeline is not loaded')
  return { result: board.value.rejected_candidates }
}
const loadClosedCandidates = (field: 'offer_cancelled_candidates' | 'not_joined_candidates') => async () => {
  if (!board.value) throw new Error('Candidate pipeline is not loaded')
  return { result: board.value[field] }
}
const loadEvaluations = async () => {
  if (!board.value) throw new Error('Candidate pipeline is not loaded')
  return { result: board.value.evaluations }
}
const activeTab = usePersistentTab('pipeline', () => ['pipeline', 'rejected', ...closedTabs.map(tab => tab.name), 'evaluations'],
  undefined, () => route.name === ROUTER_CANDIDATE_PIPELINE || route.name === `/${ROUTER_CANDIDATE_PIPELINE}`)
const moving = ref(false)
const jobMenuOpen = ref(false)
const jobSearch = ref('')
const filteredJobs = computed(() => {
  const keyword = jobSearch.value.trim().toLowerCase()
  return keyword ? jobs.value.filter(job => job.title.toLowerCase().includes(keyword)) : jobs.value
})
const onJobMenu = (open: boolean) => {
  jobMenuOpen.value = open
  if (open) jobSearch.value = ''
}
const rejectDialogOpen = ref(false)
const rejectSubmitting = ref(false)
type ClosureKind = 'reject' | 'cancelOffer' | 'notJoining'
const closureKind = ref<ClosureKind>('reject')
const closureText: Record<ClosureKind, { title: string; reason: string; success: string; error: string }> = {
  reject: { title: 'candidatePipeline.rejectTitle', reason: 'candidatePipeline.rejectionReason', success: 'candidatePipeline.rejectSuccess', error: 'candidatePipeline.rejectError' },
  cancelOffer: { title: 'candidatePipeline.cancelOfferTitle', reason: 'candidatePipeline.cancelOfferReason', success: 'candidatePipeline.cancelOfferSuccess', error: 'candidatePipeline.cancelOfferError' },
  notJoining: { title: 'candidatePipeline.notJoiningTitle', reason: 'candidatePipeline.notJoiningReason', success: 'candidatePipeline.notJoiningSuccess', error: 'candidatePipeline.notJoiningError' }
}
const rejectTarget = ref<{ id: string; name: string; stageId: string; jobId: string }>()
const rejectionReason = ref('')
const considerOtherOpenings = ref(true)
const dragging = ref<{ id: string; from: number } | null>(null)
let loadVersion = 0
let disposed = false
let clockTimer: ReturnType<typeof setInterval> | undefined
const now = ref(new Date())
const fromSidebar = ref(false)
watch(() => route.fullPath, () => {
  if (route.name === `/${ROUTER_CANDIDATE_PIPELINE}`) {
    fromSidebar.value = true
  } else if (route.name === ROUTER_CANDIDATE_PIPELINE) {
    fromSidebar.value = window.history.state?.candidatePipelineFromSidebar === true
  }
}, { immediate: true, flush: 'sync' })
const jobId = computed(() => typeof route.params.jobId === 'string' && route.params.jobId
  ? route.params.jobId
  : typeof route.query.job === 'string' ? route.query.job : '')
const displayName = (candidate: PipelineCandidate) =>
  `${candidate.preferred_name || candidate.first_name} ${candidate.last_name}`
const evaluationStatusIcons = [Timer, Calendar, undefined, ChatDotRound, WarningFilled, CircleCheck, CircleClose]
const rejectedStageColor = (candidate: PipelineCandidate) =>
  candidate.closed_at_stage_type ? stageColors[candidate.closed_at_stage_type].header : undefined
const formatDate = (date: string | null) => date ? moment(date, moment.ISO_8601, true).format(DATE_FORMAT) : '-'
const reasonIsLong = (reason: string | null) => reason != null && Array.from(reason).length > 60
const displayReason = (reason: string | null) => {
  if (!reason) return '-'
  return reasonIsLong(reason) ? `${Array.from(reason).slice(0, 57).join('')}...` : reason
}
const applicationAge = (createdAt: string) => {
  const days = applicationAgeDays(createdAt, now.value)
  if (days < 0) return $t('candidatePipeline.appliedOn', { date: createdAt.slice(0, 10) })
  if (days === 0) return $t('candidatePipeline.appliedToday')
  if (days === 1) return $t('candidatePipeline.appliedOneDayAgo')
  return $t('candidatePipeline.appliedDaysAgo', { count: days })
}

const loadBoard = async () => {
  const version = ++loadVersion
  const id = jobId.value
  board.value = undefined
  if (!id) return
  try {
    const response = await getCandidatePipeline(id)
    if (!response.success || !response.result || !Array.isArray(response.result.stages)
      || !Array.isArray(response.result.rejected_candidates) || !Array.isArray(response.result.offer_cancelled_candidates)
      || !Array.isArray(response.result.not_joined_candidates) || !Array.isArray(response.result.evaluations)
      || !Number.isInteger(response.result.pipeline_count)
      || response.result.pipeline_count < 0) throw new Error('Invalid pipeline response')
    for (const stage of response.result.stages) {
      if (!Object.prototype.hasOwnProperty.call(stageColors, stage.stage_type)) throw new Error('Invalid pipeline stage type')
      if (!Number.isInteger(stage.order)) throw new Error('Invalid pipeline stage order')
      if (!Array.isArray(stage.candidates)) throw new Error('Invalid pipeline candidates')
      for (const candidate of stage.candidates) {
        if (typeof candidate.id !== 'string' || !candidate.id.trim()) throw new Error('Invalid pipeline candidate ID')
        applicationAgeDays(candidate.created_at, now.value)
      }
      for (const candidate of stage.candidates) {
        const evaluation = candidate.evaluation
        if (evaluation && (![0, 1, 3, 4, 5, 6].includes(evaluation.current_status)
          || typeof evaluation.current_status_name !== 'string' || !evaluation.current_status_name
          || !Array.isArray(evaluation.current_owners) || evaluation.current_owners.some(owner => typeof owner !== 'string')
          || [evaluation.completed_rounds, evaluation.total_rounds, evaluation.strong_yes, evaluation.yes, evaluation.no, evaluation.strong_no, evaluation.cancelled]
            .some(value => !Number.isInteger(value) || value < 0)
          || evaluation.completed_rounds > evaluation.total_rounds
          || evaluation.strong_yes + evaluation.yes + evaluation.no + evaluation.strong_no + evaluation.cancelled !== evaluation.completed_rounds
          || !Array.isArray(evaluation.round_results) || evaluation.round_results.length !== evaluation.total_rounds
          || evaluation.round_results.some(round => typeof round.name !== 'string'
            || ![0, 1, 3, 4, 5, 6].includes(round.status)
            || (round.result !== null && ![0, 1, 3, 4].includes(round.result))
            || ((round.status === 5) !== (round.result !== null))
            || (round.result === null ? round.result_name !== null : typeof round.result_name !== 'string' || !round.result_name))
          || (evaluation.decision !== null && evaluation.decision !== 0 && evaluation.decision !== 1)
          || typeof evaluation.evaluations_completed !== 'boolean' || typeof evaluation.evaluation_decision_pending !== 'boolean'
          || (evaluation.evaluation_decision_pending_on_user_name !== null && typeof evaluation.evaluation_decision_pending_on_user_name !== 'string'))) {
          throw new Error('Invalid candidate evaluation summary')
        }
      }
    }
    for (const candidate of response.result.rejected_candidates) {
      if (typeof candidate.id !== 'string' || !candidate.id.trim()) throw new Error('Invalid rejected candidate ID')
      applicationAgeDays(candidate.created_at, now.value)
      if (candidate.closed_at) applicationAgeDays(candidate.closed_at, now.value)
      if (candidate.closed_at_stage_type && !Object.prototype.hasOwnProperty.call(stageColors, candidate.closed_at_stage_type)) {
        throw new Error('Invalid rejected stage type')
      }
      if (typeof candidate.consider_for_other_openings !== 'boolean') throw new Error('Invalid rejection preference')
    }
    for (const candidate of [...response.result.offer_cancelled_candidates, ...response.result.not_joined_candidates]) {
      if (typeof candidate.id !== 'string' || !candidate.id.trim()) throw new Error('Invalid closed candidate ID')
      applicationAgeDays(candidate.created_at, now.value)
    }
    for (const candidate of response.result.evaluations) {
      if (typeof candidate.id !== 'string' || !candidate.id.trim()) throw new Error('Invalid evaluation candidate ID')
      applicationAgeDays(candidate.created_at, now.value)
      if (candidate.round_name !== null && typeof candidate.round_name !== 'string')
        throw new Error('Invalid evaluation round name')
      if (!Array.isArray(candidate.interviewers) || candidate.interviewers.some(name => typeof name !== 'string')
          || (candidate.status !== null && ![0, 1, 3, 4, 5, 6].includes(candidate.status))
          || (candidate.status === null ? candidate.status_name !== null : typeof candidate.status_name !== 'string' || !candidate.status_name)
          || (candidate.decision !== null && candidate.decision !== 0 && candidate.decision !== 1)
          || typeof candidate.evaluations_completed !== 'boolean' || typeof candidate.evaluation_decision_pending !== 'boolean')
        throw new Error('Invalid candidate evaluation')
    }
    if (version === loadVersion) board.value = response.result
  } catch (error) {
    if (version === loadVersion) {
      console.error('Failed to load candidate pipeline', error)
      ElMessage.error($t('candidatePipeline.loadError'))
    }
  }
}
watch(jobId, (id, previousId) => {
  if (route.name !== ROUTER_CANDIDATE_PIPELINE && route.name !== `/${ROUTER_CANDIDATE_PIPELINE}`) return
  if (previousId && id !== previousId) {
    rejectDialogOpen.value = false
    rejectTarget.value = undefined
  }
  void loadBoard()
  if (!id && jobs.value.length) {
    void router.replace({ name: ROUTER_CANDIDATE_PIPELINE, params: { jobId: jobs.value[0].id }, state: { candidatePipelineFromSidebar: fromSidebar.value } })
  }
}, { immediate: true })
onMounted(async () => {
  clockTimer = setInterval(() => { now.value = new Date() }, 60_000)
  try {
    if (!route.params.jobId && jobId.value) {
      await router.replace({ name: ROUTER_CANDIDATE_PIPELINE, params: { jobId: jobId.value }, state: { candidatePipelineFromSidebar: fromSidebar.value } })
    }
    const response = await getPipelineJobs()
    if (!response.success || !Array.isArray(response.result)) throw new Error('Invalid job list')
    if (disposed) return
    jobs.value = response.result
    jobsLoaded.value = true
    if (!jobId.value && jobs.value.length) {
      await router.replace({ name: ROUTER_CANDIDATE_PIPELINE, params: { jobId: jobs.value[0].id }, state: { candidatePipelineFromSidebar: fromSidebar.value } })
    }
  } catch (error) {
    if (disposed) return
    console.error('Failed to load pipeline jobs', error)
    ElMessage.error($t('candidatePipeline.loadError'))
  }
})
onBeforeUnmount(() => {
  disposed = true
  loadVersion++
  if (clockTimer) clearInterval(clockTimer)
})
const selectJob = (id: string) => {
  if (!moving.value && !rejectSubmitting.value && id !== jobId.value) router.push({ name: ROUTER_CANDIDATE_PIPELINE, params: { boardPath: route.params.boardPath, jobId: id }, state: { candidatePipelineFromSidebar: fromSidebar.value } })
}
const candidateLink = (candidateId: string, evaluating = false, candidateJobId = jobId.value) => pipelineCandidateLink(
  route.params.boardPath, candidateJobId, candidateId, route.path, activeTab.value, fromSidebar.value, evaluating
)
const openCandidate = (candidateId: string, stageType: PipelineStageType) => {
  if (!board.value || moving.value || rejectSubmitting.value || dragging.value) return
  void router.push(candidateLink(candidateId, stageType === 'EVALUATING', board.value.job_id))
}
const handleCandidateAction = (command: string, candidate: PipelineCandidate, index: number, stageId: string) => {
  if (moving.value || rejectSubmitting.value || !board.value) return
  if (command === 'move') {
    advance(candidate.id, index)
  } else if (command === 'reject' || command === 'cancelOffer' || command === 'notJoining') {
    closureKind.value = command
    rejectTarget.value = { id: candidate.id, name: displayName(candidate), stageId, jobId: board.value.job_id }
    rejectionReason.value = ''
    considerOtherOpenings.value = true
    rejectDialogOpen.value = true
  }
}
const submitRejection = async () => {
  const target = rejectTarget.value
  if (!target || rejectSubmitting.value) return
  const action = closureKind.value
  rejectSubmitting.value = true
  try {
    const args = [target.jobId, target.id, target.stageId, rejectionReason.value.trim(), considerOtherOpenings.value] as const
    const result = action === 'reject' ? await rejectCandidate(...args) : await closeCandidate(...args, action)
    if (!result.success || result.result !== true) throw new Error('Candidate closure was not accepted')
    rejectDialogOpen.value = false
    ElMessage.success($t(closureText[action].success))
    await loadBoard()
  } catch (error) {
    console.error('Failed to close candidate application', error)
    ElMessage.error($t(closureText[action].error))
  } finally {
    rejectSubmitting.value = false
  }
}
const dragStart = (event: DragEvent, id: string, from: number) => {
  if (moving.value) { event.preventDefault(); return }
  dragging.value = { id, from }
  event.dataTransfer?.setData('text/plain', id)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}
const dragOver = (event: DragEvent, index: number) => {
  if (!moving.value && dragging.value && index === dragging.value.from + 1) event.preventDefault()
}
const drop = (event: DragEvent, index: number) => {
  if (!dragging.value || index !== dragging.value.from + 1 || moving.value) return
  event.preventDefault()
  const { id, from } = dragging.value
  dragging.value = null
  void advance(id, from)
}
const advance = (id: string, fromIndex: number) => {
  const current = board.value
  if (!current || moving.value) return
  const from = current.stages[fromIndex]
  const to = current.stages[fromIndex + 1]
  const candidateIndex = from?.candidates.findIndex(candidate => candidate.id === id) ?? -1
  if (!from || !to || candidateIndex < 0) return
  moving.value = true
  const [candidate] = from.candidates.splice(candidateIndex, 1)
  to.candidates.unshift(candidate)
  const cancelMove = () => {
    to.candidates.splice(to.candidates.findIndex(item => item.id === id), 1)
    from.candidates.splice(candidateIndex, 0, candidate)
    moving.value = false
  }
  mittBus.emit(OPEN_DIALOG, {
    title: $t('candidatePipeline.title'),
    content: escape($t('candidatePipeline.confirmMove', { name: displayName(candidate), stage: to.name })),
    center: 'center',
    size: 'small',
    showCancelButton: true,
    cancelButtonText: $t('button.cancel'),
    confirmButtonText: $t('button.confirm'),
    cancel: cancelMove,
    confirm: async () => {
      try {
        const result = await moveCandidate(current.job_id, id, from.id, to.id)
        if (!result.success || result.result !== true) throw new Error('Move was not accepted')
        await loadBoard()
      } catch (error) {
        console.error('Failed to move candidate', error)
        ElMessage.error($t('candidatePipeline.moveError'))
        await loadBoard()
      } finally {
        moving.value = false
      }
    }
  })
}
</script>

<style lang="less" scoped>
@import './evaluationDecisionTag.less';
.pipeline-page { height: 100%; overflow: auto; padding: 2em 1.5em; }
.job-switcher { outline: none; border: 0; background: none; padding: 0; color: inherit; cursor: pointer; display: inline-flex; gap: 5px; align-items: center; font: inherit; }
.pipeline-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 24px; }
.pipeline-header h1 { font-size: 24px; margin: 0 0 8px; }
.pipeline-header p { color: var(--color-gray); margin: 0; }
.job-subtitle { font-size: 14px; font-weight: 500; }
.actions { display: flex; white-space: nowrap; }
.ats-tabs :deep(.el-tabs__header) { margin-bottom: 15px;}
.ats-tabs :deep(.el-tabs__item) { font-size:12px; font-weight: 600;}
.candidate-name-link { color: var(--el-color-primary); }
.candidate-name-link:hover { text-decoration: underline; }
.board { display: flex; gap: 8px; overflow-x: auto; align-items: stretch; padding-bottom: 20px; }
.stage { flex: 0 0 225px; border-radius: 8px; min-height: 650px; box-shadow: inset 0 0 0 1px #e3edf7; }
.stage-header { margin-bottom: 10px; padding: 14px 10px; border-radius: 6px; }
.stage h2 { font-size: 14.5px; margin: 0; display: flex; justify-content: space-between; align-items: center; }
.count { border-radius: 12px; background: #e4e7ed; padding: 2px 8px; }
.candidates-container { padding: 14px 10px; }
.candidate { background: white; border-radius: 6px; padding: 12px 6px 12px 12px; margin-bottom: 10px; overflow-wrap: anywhere; box-shadow: inset 0 0 0 1px #e3edf7; }
.candidate[draggable="true"] { cursor: grab; }
.candidate-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; font-size: 12.5px;font-weight: 600;}
.candidate-actions { border: 0; padding: 0; background: none; cursor: pointer; color: var(--color-gray); font-size: 18px; }
.candidate-actions .el-icon { transform: rotate(90deg); }
.candidate-meta-side { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.ai-icon { font-size: 15px; margin-bottom: -19px;}
.candidate-meta { display: flex; align-items: center; gap: 8px; }
.candidate-meta-details { flex: 1; min-width: 0; }
.candidate-detail { display: flex; align-items: center; gap: 6px; color: var(--color-gray); font-size: 11.8px; margin-top: 6px; }
.evaluation-detail { font-size: 11.8px; margin-top: 6px; }
.overall-result-label { font-weight: 600; }
.evaluation-progress { flex: 0 0 auto; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.evaluation-progress :deep(.el-progress--line) { width: 100%; }
.evaluation-progress :deep(.el-progress__text) { font-size: 11.8px !important; }
.evaluation-progress :deep(.el-progress--circle .el-progress__text) { min-width: 0; }
.rejected-stage { display: inline-block; padding: 4px 8px; border-radius: 6px; }
.additional-interviewers { cursor: help; }
.empty { color: var(--color-gray); font-size: 13px; }
@media (max-width: 700px) { .pipeline-header { align-items: flex-start; flex-direction: column; } }
</style>
<style lang="less">
.dropdown-search { display: flex; width: auto; min-width: 160px; box-sizing: border-box; margin: 6px 10px; }
.el-dropdown-menu__item.is-current-option { font-weight:600; color: var(--el-color-primary); background: var(--el-dropdown-menuItem-hover-fill); cursor: default; }
.candidate-card-tooltip.el-fade-in-linear-enter-active,
.candidate-card-tooltip.el-fade-in-linear-leave-active { transition-duration: 0.03s; }
.rejection-reason-tooltip, .ai-reason-tooltip { max-width: 400px; white-space: pre-wrap; }
</style>
