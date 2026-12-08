<template>
  <div v-loading="loading">
    <template v-if="evaluations">
      <p v-if="!evaluations.initialized">{{ $t('candidatePipeline.noEvaluations') }}</p>
      <template v-else>
        <div class="progress-header">
          <h2>{{ $t('candidatePipeline.evaluationProgress') }}</h2>
          <el-progress class="progress-bar" :stroke-width="6" :percentage="evaluationPercentage(progress)" :color="evaluationColor(progress)">
            <span>{{ progress.completed_rounds }}/{{ progress.total_rounds }}</span>
          </el-progress>
          <el-button v-if="editable && currentRound" :disabled="saving" @click="openAdd">{{ $t('candidatePipeline.addRound') }}</el-button>
        </div>
        <div v-if="editable && evaluations.can_decide && !currentRound" class="controls final-decision-controls">
          <span id="final-hiring-decision-label" class="final-hiring-decision-label">{{ $t('candidatePipeline.finalHiringDecision') }}</span>
          <el-radio-group v-model="decision" :disabled="saving" aria-labelledby="final-hiring-decision-label">
            <el-radio :label="0">{{ decisionLabel(0) }}</el-radio>
            <el-radio :label="1">{{ decisionLabel(1) }}</el-radio>
          </el-radio-group>
          <el-button type="primary" :disabled="decision === null || saving" @click="openDecision">{{ $t('button.confirm') }}</el-button>
        </div>
        <div v-else-if="evaluations.decision !== null" class="controls final-decision-controls">
          <span class="final-hiring-decision-label">{{ $t('candidatePipeline.finalHiringDecision') }}:</span>
          <span class="result-tag" :style="{ backgroundColor: evaluationResultColor(evaluations.decision) }">{{ decisionLabel(evaluations.decision) }}</span>
        </div>
        <section v-for="(round, index) in evaluations.rounds" :key="round.id" class="round" :class="{ 'round-completed': round.status === 5, 'round-current': currentRound?.id === round.id }">
          <span class="round-status-icon" :class="{ 'round-status-completed': round.status === 5, 'round-status-current': currentRound?.id === round.id }" aria-hidden="true">
            <el-icon><Check v-if="round.status === 5" /><Close v-else-if="round.status === 6" /><CaretRight v-else-if="currentRound?.id === round.id" /><Clock v-else /></el-icon>
          </span>
          <div class="round-header">
            <div class="round-header-details">
              <div class="round-title">
                <h2>{{ index + 1 }}. {{ round.name }} </h2>
                <span v-if="round.result !== null && round.result_name !== null" class="result-tag" :class="{ 'light-result': round.result >= 2 }" :style="{ backgroundColor: evaluationResultColor(round.result) }">{{ $t(evaluationEnumKey(round.result_name)) }}</span>
              </div>
              <p>
                <span class="round-status-label">{{ $t(evaluationEnumKey(round.status_name)) }}</span><template v-if="statusDate(round)">: </template>
                <span v-if="statusDate(round)" class="date-with-icon">
                  <el-icon v-if="round.status === 1"><Calendar /></el-icon> {{ formatStatusDate(round) }}
                </span>
                <EvaluationScheduleDetails v-if="round.status === 1 && round.duration_minutes" :duration="round.duration_minutes" :location-type="round.location_type" :location="round.location" />
              </p>
              <p v-if="round.status > 1 && round.status !== 6 && round.scheduled_at">{{ $t('candidatePipeline.interviewedAt') }}: {{ formatDate(round.scheduled_at) }}
                <EvaluationScheduleDetails v-if="round.duration_minutes" :duration="round.duration_minutes" :location-type="round.location_type" :location="round.location" />
              </p>
            </div>
            <div class="controls">
              <el-button v-if="editable && currentRound?.id === round.id && (round.status === 0 || round.status === 1)" :disabled="saving" @click="openInterviewers(round)">{{ $t('candidatePipeline.changeInterviewers') }}</el-button>
              <el-button v-if="editable && currentRound?.id === round.id && round.status !== 4 && canSchedule(round)" :disabled="saving" @click="openCancelRound(round)">{{ $t('candidatePipeline.cancelRound') }}</el-button>
              <el-button v-if="editable && currentRound?.id === round.id && round.status !== 4 && canSchedule(round)" :disabled="saving" @click="openSchedule(round)">{{ $t(round.status === 1 || round.status === 3 ? 'candidatePipeline.reschedule' : 'candidatePipeline.schedule') }}</el-button>
            </div>
          </div>
          <div>
            <div class="interviwer-header">{{ $t('candidatePipeline.interviewer') }}</div>
            <div v-if="!round.interviewers?.length">{{ $t('candidatePipeline.noInterviewers') }}</div>
            <div v-for="item in interviewerRows(round)" :key="item.id" class="interviewer-row">
              <span class="interviewer-name">{{ interviewerName(item.id) }}</span>
              <div class="interviewer-status" :class="{ 'feedback-submitted': round.status > 1 && item.feedback }">
                <span class="status-text">
                  <el-icon><CircleCheck v-if="round.status > 1 && item.feedback" /><Clock v-else /></el-icon>
                  {{ round.status === 6 && !item.feedback ? $t('candidatePipeline.cancelled') : round.status <= 1 ? $t('candidatePipeline.pending') : item.feedback ? $t('candidatePipeline.feedbackSubmitted') : $t('candidatePipeline.feedbackPending') }}
                </span>
                <small v-if="round.status > 1 && item.feedback?.submitted_at">{{ formatDate(item.feedback.submitted_at) }}</small>
              </div>
              <div class="feedback-action">
                <el-link v-if="round.status > 1 && item.feedback" href="#" type="primary" :underline="false" :disabled="feedbackLoading" @click.prevent="openFeedback(round, item.id)">{{ $t('candidatePipeline.viewFeedback') }}</el-link>
                <el-button v-else-if="item.id === evaluations.current_user_id && canSubmitRoundFeedback(round, item.id)" class="btn-primary-gradient" size="small" :disabled="saving || feedbackLoading" @click="openFeedback(round)">{{ $t('candidatePipeline.submitFeedback') }}</el-button>
              </div>
              <span v-if="round.status > 1 && item.feedback && item.feedback.result !== null && item.feedback.result_name !== null" class="result-tag result-tag-interviewer" :class="{ 'light-result': item.feedback.result >= 2 }" :style="{ backgroundColor: evaluationResultColor(item.feedback.result) }">{{ $t(evaluationEnumKey(item.feedback.result_name)) }}</span>
            </div>
          </div>
          <div v-if="editable && currentRound?.id === round.id && round.status === 4 && evaluations.can_resolve_conflict" class="controls">
            <el-select v-model="conflictResult" :placeholder="$t('candidatePipeline.selectResult')" :disabled="saving">
              <el-option v-for="option in evaluations.result_options" :key="option.id" :label="$t(evaluationEnumKey(option.name))" :value="option.id" />
            </el-select>
            <el-popconfirm :title="$t('candidatePipeline.confirmRoundResult')" @confirm="saveConflictResult(round.id)">
              <template #reference><el-button type="primary" :disabled="conflictResult === null || saving">{{ $t('candidatePipeline.resolveConflict') }}</el-button></template>
            </el-popconfirm>
          </div>
        </section>
      </template>
    </template>
    <div v-else-if="loadFailed">
      <p>{{ $t('candidatePipeline.evaluationLoadError') }}</p>
      <el-button :disabled="loading" @click="load">{{ $t('candidatePipeline.retryEvaluations') }}</el-button>
    </div>
    <el-dialog v-model="feedbackOpen" align-center append-to-body :title="$t('candidatePipeline.feedbackTitle', { name: feedbackRoundName })" width="min(560px, 90vw)"
      :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <dl v-if="feedbackReadOnly" v-loading="feedbackLoading" class="feedback-view">
        <dt>{{ $t('candidatePipeline.feedbackResult') }}</dt>
        <dd><span v-if="feedback.result !== null && feedback.result_name !== null" class="result-tag" :class="{ 'light-result': feedback.result >= 2 }" :style="{ backgroundColor: evaluationResultColor(feedback.result) }">{{ $t(evaluationEnumKey(feedback.result_name)) }}</span>
        </dd>
        <dt>{{ $t('candidatePipeline.feedbackOverall') }}</dt><dd>{{ feedback.overall_feedback || '-' }}</dd>
        <dt>{{ $t('candidatePipeline.feedbackStrengths') }}</dt><dd>{{ feedback.strengths || '-' }}</dd>
        <dt>{{ $t('candidatePipeline.feedbackAreasForImprovement') }}</dt><dd>{{ feedback.areas_for_improvement || '-' }}</dd>
      </dl>
      <el-form v-else v-loading="feedbackLoading" class="feedback-form" label-position="top" :disabled="saving">
        <el-form-item class="feedback-label" :label="$t('candidatePipeline.feedbackResult')" required>
          <el-radio-group v-model="feedback.result">
            <el-radio v-for="option in evaluations?.result_options" :key="option.id" :label="option.id">{{ $t(evaluationEnumKey(option.name)) }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item class="feedback-label" :label="$t('candidatePipeline.feedbackOverall')">
          <el-input v-model="feedback.overall_feedback" type="textarea" :rows="5" maxlength="1000" show-word-limit />
        </el-form-item>
        <el-form-item class="feedback-label" :label="$t('candidatePipeline.feedbackStrengths')">
          <el-input v-model="feedback.strengths" type="textarea" :rows="5" maxlength="1000" show-word-limit />
        </el-form-item>
        <el-form-item class="feedback-label" :label="$t('candidatePipeline.feedbackAreasForImprovement')">
          <el-input v-model="feedback.areas_for_improvement" type="textarea" :rows="5" maxlength="1000" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="feedbackOpen = false">{{ $t('button.cancel') }}</el-button>
        <el-button v-if="!feedbackReadOnly" :disabled="saving || feedbackLoading" @click="submitFeedback(false)">{{ $t('candidatePipeline.saveDraft') }}</el-button>
        <el-button v-if="!feedbackReadOnly" type="primary" :loading="saving" :disabled="feedbackLoading" @click="submitFeedback(true)">{{ $t('candidatePipeline.submitFeedback') }}</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="dialogOpen" :title="$t(dialogTitle)" :width="dialogMode === 'schedule' ? 'min(600px, 90vw)' : 'min(500px, 90vw)'" :align-center="true"
      :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <el-form label-position="top" :disabled="saving" @submit.prevent="submitDialog">
        <p v-if="dialogMode === 'cancel'">{{ $t('candidatePipeline.confirmCancelRound') }}</p>
        <p v-if="dialogMode === 'decision'">{{ $t('candidatePipeline.confirmDecision') }}</p>
        <template v-if="dialogMode === 'add'">
          <el-form-item :label="$t('candidatePipeline.addAfter')" required>
            <el-select v-model="form.addAfterRoundId" class="full-width">
              <el-option v-for="item in availableRounds" :key="item.round.id" :label="`${item.number}. ${item.round.name}`" :value="item.round.id" />
            </el-select>
          </el-form-item>
          <el-form-item :label="$t('candidatePipeline.roundName')" required><el-input v-model="form.name" maxlength="30" /></el-form-item>
          <el-form-item :label="$t('candidatePipeline.roundDescription')"><el-input v-model="form.description" maxlength="100" type="textarea" /></el-form-item>
          <el-form-item :label="$t('candidatePipeline.roundType')" required>
            <el-select v-model="form.roundType" class="full-width">
              <el-option v-for="(key, index) in roundTypes" :key="key" :label="$t(`candidatePipeline.${key}`)" :value="index" />
            </el-select>
          </el-form-item>
        </template>
        <el-form-item v-if="dialogMode === 'schedule'" :label="$t('candidatePipeline.scheduleTime')" required>
          <el-date-picker v-model="form.scheduledAt" class="schedule-short-input" type="datetime" />
        </el-form-item>
        <el-form-item v-if="dialogMode === 'schedule'" :label="$t('candidatePipeline.interviewDuration')" required>
          <el-input-number v-model="form.durationMinutes" class="schedule-short-input" :min="1" :precision="0" />
        </el-form-item>
        <template v-if="dialogMode === 'schedule'">
          <el-form-item :label="$t('candidatePipeline.evaluationLocationType')" required>
            <el-radio-group v-model="form.locationType">
              <el-radio label="ONLINE">{{ $t('candidatePipeline.locationOnline') }}</el-radio>
              <el-radio label="ONSITE">{{ $t('candidatePipeline.locationOnsite') }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item :label="$t(form.locationType === 'ONLINE' ? 'candidatePipeline.evaluationLink' : 'candidatePipeline.evaluationLocation')" required>
            <el-input v-model="form.location" class="full-width" maxlength="1000" show-word-limit />
          </el-form-item>
        </template>
        <el-form-item v-if="dialogMode === 'add' || dialogMode === 'interviewers'" :label="$t('candidatePipeline.interviewer')">
          <el-select v-model="form.interviewers" class="interviewer-select full-width" multiple collapse-tags :max-collapse-tags="2" collapse-tags-tooltip filterable clearable @mouseover="showFullTagText">
            <el-option v-for="user in evaluations?.interviewers ?? []" :key="user.id" :value="user.id" :label="`${user.name} (${user.email})`" class="form-select-li">
              <el-checkbox :value="form.interviewers.includes(user.id)" style="pointer-events: none"><span class="title">{{ user.name }}</span><span>{{ user.email }}</span></el-checkbox>
            </el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="dialogOpen = false">{{ $t('button.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="submitDialog">{{ $t('button.confirm') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Calendar, CaretRight, Check, CircleCheck, Clock, Close } from '@element-plus/icons-vue'
import EvaluationScheduleDetails from './EvaluationScheduleDetails.vue'
import {
  getCandidateEvaluations, scheduleEvaluation, cancelEvaluationRound, changeEvaluationInterviewers,
  addEvaluationRound, decideEvaluations, getEvaluationFeedback, getSubmittedEvaluationFeedback, saveEvaluationFeedback, recordEvaluationResult
} from '@/api/modules/candidatePipeline'
import type { CandidateEvaluations, EvaluationResult } from '@/api/modules/candidatePipeline'
import type { ResultData } from '@/api/interface'
import { useLocale } from '@/hooks/useLocale'
import { canSubmitRoundFeedback, evaluationEnumKey, evaluationColor, evaluationPercentage, evaluationResultColor } from '../evaluationProgress'

type Round = CandidateEvaluations['rounds'][number]
type Result = EvaluationResult
const props = defineProps<{ candidateId: string; feedbackRoundId?: string }>()
const emit = defineEmits<{ (event: 'feedback-request-handled'): void }>()
const { $t } = useLocale()
const evaluations = ref<CandidateEvaluations>()
const loading = ref(false)
const loadFailed = ref(false)
const saving = ref(false)
const currentRound = computed(() => evaluations.value?.rounds.find(round => round.status !== 5 && round.status !== 6))
const availableRounds = computed(() => (evaluations.value?.rounds ?? [])
  .map((round, index) => ({ round, number: index + 1 }))
  .filter(item => currentRound.value && item.round.order >= currentRound.value.order))
const editable = computed(() => evaluations.value?.can_manage && evaluations.value.decision === null)
const conflictResult = ref<Result | null>(null)
const decision = ref<0 | 1 | null>(null)
const dialogOpen = ref(false)
const feedbackOpen = ref(false)
const feedbackLoading = ref(false)
const feedbackReadOnly = ref(false)
const feedbackRoundId = ref('')
const feedbackRoundName = ref('')
const feedback = reactive<{ result: EvaluationResult | null; result_name: string | null; overall_feedback: string; strengths: string; areas_for_improvement: string }>({
  result: null, result_name: null, overall_feedback: '', strengths: '', areas_for_improvement: ''
})
const dialogMode = ref<'schedule' | 'interviewers' | 'add' | 'cancel' | 'decision'>('add')
const selectedRound = ref<string>()
const form = reactive<{ name: string; description: string; roundType: 0 | 1 | 2 | 3; scheduledAt: Date | null; durationMinutes: number | undefined; locationType: 'ONLINE' | 'ONSITE'; location: string; interviewers: string[]; addAfterRoundId: string }>({
  name: '', description: '', roundType: 3, scheduledAt: null, durationMinutes: undefined, locationType: 'ONLINE', location: '', interviewers: [], addAfterRoundId: ''
})
const roundTypes = ['roundTypeHr', 'roundTypeFunctional', 'roundTypeExecutive', 'roundTypeCustom']
const dialogTitle = computed(() => `candidatePipeline.${dialogMode.value === 'add' ? 'addRound' : dialogMode.value === 'schedule' ? 'schedule' : dialogMode.value === 'cancel' ? 'cancelRound' : dialogMode.value === 'decision' ? 'finalHiringDecision' : 'changeInterviewers'}`)
const decisionLabel = (value: number) => $t(`candidatePipeline.${['hire', 'noHire'][value]}`)
const interviewerName = (id: string) => evaluations.value?.interviewers.find(user => user.id === id)?.name || id
const interviewerRows = (round: Round) => (round.interviewers ?? []).map(id => ({
  id, feedback: round.submitted_feedback.find(item => item.interviewer_id === id)
}))
const canSchedule = (round: Round) => (round.interviewers?.length ?? 0) <= 1
  || !round.submitted_interviewers.some(id => round.interviewers?.includes(id))
const formatDate = (date: string) => new Date(date).toLocaleString()
const statusDate = (round: Round) => round.status === 1 ? round.scheduled_at : round.status > 1 ? round.status_changed_at : null
const formatStatusDate = (round: Round) => {
  const date = statusDate(round)
  return date ? formatDate(date) : ''
}
const showFullTagText = (event: MouseEvent) => {
  const element = (event.target as HTMLElement).closest('.el-select__tags-text') as HTMLElement | null
  if (element && !element.title) element.title = element.textContent?.trim() ?? ''
}
const progress = computed(() => {
  const rounds = evaluations.value?.rounds ?? []
  return {
    total_rounds: rounds.length,
    completed_rounds: rounds.filter(round => round.status === 5 || round.status === 6).length,
    strong_yes: rounds.filter(round => round.result === 0).length,
    strong_no: rounds.filter(round => round.result === 1).length,
    yes: rounds.filter(round => round.result === 3).length,
    no: rounds.filter(round => round.result === 4).length
  }
})
let disposed = false

const load = async () => {
  loading.value = true
  loadFailed.value = false
  try {
    const response = await getCandidateEvaluations(props.candidateId)
    if (!response.success || !response.result || !Array.isArray(response.result.rounds)
      || !Array.isArray(response.result.interviewers) || typeof response.result.can_manage !== 'boolean'
      || typeof response.result.current_user_id !== 'string'
      || !Array.isArray(response.result.result_options) || response.result.result_options.some(option =>
        ![0, 1, 3, 4].includes(option.id) || typeof option.name !== 'string' || !option.name)
      || response.result.result_options.length !== 4 || new Set(response.result.result_options.map(option => option.id)).size !== 4
      || typeof response.result.can_decide !== 'boolean' || typeof response.result.can_resolve_conflict !== 'boolean' || typeof response.result.initialized !== 'boolean'
      || (response.result.decision !== null && response.result.decision !== 0 && response.result.decision !== 1)
      || response.result.interviewers.some(user => typeof user.id !== 'string' || typeof user.name !== 'string' || typeof user.email !== 'string')
      || response.result.rounds.some(round => typeof round.id !== 'string' || !Number.isInteger(round.order)
        || ![0, 1, 3, 4, 5, 6].includes(round.status)
        || typeof round.status_name !== 'string' || !round.status_name
        || typeof round.can_enter_feedback !== 'boolean'
        || !Array.isArray(round.submitted_interviewers) || round.submitted_interviewers.some(id => typeof id !== 'string')
        || !Array.isArray(round.submitted_feedback) || round.submitted_feedback.some(item =>
          typeof item.interviewer_id !== 'string'
          || (item.result !== null && ![0, 1, 3, 4].includes(item.result))
          || (item.result === null ? item.result_name !== null : typeof item.result_name !== 'string' || !item.result_name)
          || (item.submitted_at !== null && (typeof item.submitted_at !== 'string' || Number.isNaN(new Date(item.submitted_at).getTime()))))
        || (round.duration_minutes !== null && (!Number.isInteger(round.duration_minutes) || round.duration_minutes <= 0))
        || (round.location_type !== null && round.location_type !== 'ONLINE' && round.location_type !== 'ONSITE')
        || (round.location !== null && (typeof round.location !== 'string' || round.location.length > 1000))
        || (round.status_changed_at !== null && Number.isNaN(new Date(round.status_changed_at).getTime()))
        || (round.result !== null && ![0, 1, 3, 4].includes(round.result))
        || (round.result === null ? round.result_name !== null : typeof round.result_name !== 'string' || !round.result_name)
        || ((round.status === 5) !== (round.result !== null))
        || (round.scheduled_at !== null && Number.isNaN(new Date(round.scheduled_at).getTime()))
        || (round.interviewers !== null && (!Array.isArray(round.interviewers)
          || round.interviewers.some(id => typeof id !== 'string'))))) {
      throw new Error('Invalid evaluations')
    }
    if (!disposed) {
      response.result.rounds.sort((a, b) => a.order - b.order)
      evaluations.value = response.result
    }
  } catch (error) {
    if (!disposed) {
      evaluations.value = undefined
      loadFailed.value = true
      console.error('Failed to load evaluations', error)
      ElMessage.error($t('candidatePipeline.evaluationLoadError'))
    }
  } finally {
    if (!disposed) loading.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => { disposed = true })

const mutate = async (action: () => Promise<ResultData<boolean>>) => {
  if (saving.value) return
  saving.value = true
  try {
    const response = await action()
    if (!response.success || response.result !== true) throw new Error('Evaluation update was not accepted')
    if (!disposed) {
      dialogOpen.value = false
      conflictResult.value = null
      decision.value = null
      ElMessage.success($t('candidatePipeline.evaluationSaved'))
      await load()
    }
  } catch (error) {
    if (!disposed) {
      console.error('Failed to update evaluations', error)
      ElMessage.error($t('candidatePipeline.evaluationSaveError'))
      await load()
    }
  } finally {
    if (!disposed) saving.value = false
  }
}
const openFeedback = async (round: Round, interviewerId?: string) => {
  if (feedbackLoading.value) return
  feedbackRoundId.value = round.id
  feedbackRoundName.value = round.name
  feedbackReadOnly.value = interviewerId !== undefined
  Object.assign(feedback, { result: null, result_name: null, overall_feedback: '', strengths: '', areas_for_improvement: '' })
  feedbackOpen.value = true
  feedbackLoading.value = true
  try {
    const response = interviewerId
      ? await getSubmittedEvaluationFeedback(props.candidateId, round.id, interviewerId)
      : await getEvaluationFeedback(props.candidateId, round.id)
    if (!response.success || !response.result) throw new Error('Invalid feedback')
    if (response.result.result !== null && ![0, 1, 3, 4].includes(response.result.result)) throw new Error('Invalid feedback result')
    if (response.result.result === null ? response.result.result_name !== null
      : typeof response.result.result_name !== 'string' || !response.result.result_name) throw new Error('Invalid feedback result name')
    if (interviewerId && !response.result.submitted) throw new Error('Feedback has not been submitted')
    if (!disposed && feedbackRoundId.value === round.id) {
      const saved = response.result
      Object.assign(feedback, { result: saved.result, result_name: saved.result_name, overall_feedback: saved.overall_feedback ?? '',
        strengths: saved.strengths ?? '', areas_for_improvement: saved.areas_for_improvement ?? '' })
    }
  } catch (error) {
    if (!disposed) {
      feedbackOpen.value = false
      console.error('Failed to load feedback', error)
      ElMessage.error($t('candidatePipeline.feedbackLoadError'))
      await load()
    }
  } finally {
    if (!disposed) feedbackLoading.value = false
  }
}
let handledFeedbackRoundId: string | undefined
watch([() => props.feedbackRoundId, evaluations, feedbackLoading, saving], ([roundId, data, feedbackBusy, savingFeedback]) => {
  if (!roundId) {
    handledFeedbackRoundId = undefined
    return
  }
  if (!data || feedbackBusy || savingFeedback || handledFeedbackRoundId === roundId) return
  handledFeedbackRoundId = roundId
  emit('feedback-request-handled')
  const round = data.rounds.find(item => item.id === roundId)
  if (!data.initialized || !round || !canSubmitRoundFeedback(round, data.current_user_id)) {
    ElMessage.warning($t('candidatePipeline.feedbackUnavailable'))
    return
  }
  void openFeedback(round)
}, { immediate: true })
const submitFeedback = async (submit: boolean) => {
  if (saving.value || feedbackLoading.value || !feedbackRoundId.value) return
  if (submit && feedback.result === null) { ElMessage.error($t('candidatePipeline.feedbackResultRequired')); return }
  saving.value = true
  try {
    const response = await saveEvaluationFeedback(props.candidateId, feedbackRoundId.value, {
      result: feedback.result, overall_feedback: feedback.overall_feedback.trim() || null,
      strengths: feedback.strengths.trim() || null, areas_for_improvement: feedback.areas_for_improvement.trim() || null
    }, submit)
    if (!response.success || response.result !== true) throw new Error('Feedback was not accepted')
    if (!disposed) {
      feedbackOpen.value = false
      ElMessage.success($t(submit ? 'candidatePipeline.feedbackSubmitted' : 'candidatePipeline.feedbackDraftSaved'))
      if (submit) await load()
    }
  } catch (error) {
    if (!disposed) {
      console.error('Failed to save feedback', error)
      ElMessage.error($t('candidatePipeline.feedbackSaveError'))
      await load()
    }
  } finally {
    if (!disposed) saving.value = false
  }
}
const openSchedule = (round: Round) => {
  dialogMode.value = 'schedule'
  selectedRound.value = round.id
  form.scheduledAt = new Date()
  form.durationMinutes = 60
  form.locationType = round.location_type ?? 'ONLINE'
  form.location = round.location ?? ''
  dialogOpen.value = true
}
const openDecision = () => {
  dialogMode.value = 'decision'
  dialogOpen.value = true
}
const openCancelRound = (round: Round) => {
  dialogMode.value = 'cancel'
  selectedRound.value = round.id
  dialogOpen.value = true
}
const openInterviewers = (round: Round) => {
  dialogMode.value = 'interviewers'
  selectedRound.value = round.id
  form.interviewers = [...(round.interviewers ?? [])]
  dialogOpen.value = true
}
const openAdd = () => {
  dialogMode.value = 'add'
  form.name = ''
  form.description = ''
  form.roundType = 3
  form.interviewers = []
  form.addAfterRoundId = ''
  dialogOpen.value = true
}
const submitDialog = () => {
  if (dialogMode.value === 'add') {
    if (!form.name.trim() || !form.addAfterRoundId) { ElMessage.error($t('candidatePipeline.requiredEvaluationFields')); return }
    void mutate(() => addEvaluationRound(props.candidateId, {
      name: form.name.trim(), description: form.description.trim() || null,
      round_type: form.roundType, interviewers: form.interviewers, add_after_round_id: form.addAfterRoundId
    }))
  } else if (dialogMode.value === 'schedule') {
    if (!selectedRound.value || !form.scheduledAt || Number.isNaN(form.scheduledAt.getTime())
      || !form.durationMinutes || !Number.isInteger(form.durationMinutes) || form.durationMinutes < 1
      || (form.locationType !== 'ONLINE' && form.locationType !== 'ONSITE') || !form.location.trim() || form.location.length > 1000) {
      ElMessage.error($t('candidatePipeline.requiredEvaluationFields')); return
    }
    const roundId = selectedRound.value
    const scheduledAt = form.scheduledAt.toISOString()
    const duration = form.durationMinutes
    const locationType = form.locationType
    const location = form.location.trim()
    void mutate(() => scheduleEvaluation(props.candidateId, roundId, scheduledAt, duration, locationType, location))
  } else if (dialogMode.value === 'cancel' && selectedRound.value) {
    const roundId = selectedRound.value
    void mutate(() => cancelEvaluationRound(props.candidateId, roundId))
  } else if (dialogMode.value === 'interviewers' && selectedRound.value) {
    const roundId = selectedRound.value
    void mutate(() => changeEvaluationInterviewers(props.candidateId, roundId, form.interviewers))
  } else if (dialogMode.value === 'decision' && decision.value !== null) {
    const value = decision.value
    void mutate(() => decideEvaluations(props.candidateId, value))
  }
}
const saveConflictResult = (roundId: string) => {
  const value = conflictResult.value
  if (value !== null) void mutate(() => recordEvaluationResult(props.candidateId, roundId, value))
}
</script>

<style lang="less" scoped>
@import '@/styles/interviewer-select.less';
h2 { font-size: 16px; }
small { color: var(--color-gray); font-weight: normal; }
.round { position: relative; margin: 16px 0 16px 34px; padding: 14px; border: 1px solid #e3edf7; border-radius: 6px; }
.round:not(:last-of-type)::before { content: ''; position: absolute; left: -24px; top: 25px; width: 2px; height: calc(100% + 16px); background: #909399; }
.round-completed:not(:last-of-type)::before { background: #009b49; }
.round-current:not(:last-of-type)::before { background: #d99a00; }
.round-status-icon { position: absolute; z-index: 1; top: 14px; left: -34px; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; background: #909399; color: #fff; font-size: 13px; }
.round-status-icon :deep(svg) { stroke: currentColor; stroke-width: 32px; stroke-linejoin: round; }
.round-status-completed { background: #009b49; }
.round-status-current { background: #d99a00; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0px 0; }
.controls :deep(.el-button + .el-button) { margin-left: 0; }
.final-decision-controls { margin-top: 12px; justify-content: flex-end; }
.final-decision-controls :deep(.el-radio) { margin-right: 14px; font-weight: 700;}
.final-hiring-decision-label { font-weight: 800; margin-right: 12px; font-size:13px; }
.progress-header { display: flex; align-items: center; gap: 76px; flex-wrap: wrap; margin-top:16px; }
.round-header { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.round-header-details { min-width: 0; }
.round-title { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; }
.progress-header h2, .round-header h2 { margin: 0; }
.progress-bar { flex: 1; min-width: 60px; }
.round-header .controls { margin-left: auto; }
.round-status-label { font-weight: 600; }
.interviwer-header { font-weight: 600; margin-top: 16px; }
.interviewer-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: center; gap: 10px; margin-bottom: 8px; font-weight: 500; }
.interviewer-name { overflow-wrap: anywhere; }
.interviewer-status { display: flex; flex-direction: column; gap: 3px; }
.feedback-action :deep(.el-link__inner) { text-decoration: underline; font-weight: 600;}
.status-text, .date-with-icon { display: inline-flex; align-items: center; gap: 4px; }
.feedback-submitted, .feedback-submitted small { color: #166534; }
.result-tag { display: inline-block; color: #fff; border-radius: 16px; padding: 5px 16px; font-size: 13px; font-weight: 500; width: fit-content; }
.result-tag-interviewer { padding: 3px 14px; font-size: 12.3px;}
@media (max-width: 700px) { .interviewer-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.schedule-short-input.el-date-editor, .schedule-short-input.el-input-number { width: min(220px, 100%); }
.full-width { width: 100%; }
.feedback-view dt { font-weight: 600; }
.feedback-view dd { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; margin-bottom: 16px; }
.feedback-form .feedback-label.el-form-item :deep(.el-form-item__label) { font-weight: 500; margin-bottom: 4px; }

</style>
