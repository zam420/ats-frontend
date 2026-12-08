<template>
  <EspMain :title="$t('dashboard.welcome', { name: store.userInfo.name })" custom-class="dashboard">
    <template #right>
      <label class="period-control">
        <span>{{ $t('dashboard.statisticsPeriod') }}</span>
        <el-select v-model="period" :aria-label="$t('dashboard.statisticsPeriod')" :disabled="!periods.length">
          <el-option v-for="option in periods" :key="option.id" :label="option.name" :value="option.id" />
        </el-select>
      </label>
    </template>
    <el-alert v-if="error" :title="$t('dashboard.loadError')" type="error" :closable="false" />
    <div v-if="dashboardType" v-loading="loading" class="dashboard-content">
      <template v-if="data">
        <section class="summary-grid">
          <article v-for="item in summary" :key="item.label" class="widget summary-card">
            <h2>{{ $t(item.label) }}</h2>
            <div class="summary-values">
              <strong>{{ item.count }}</strong>
              <p v-if="item.change && item.change.difference !== null && item.change.percentage !== null"
                :class="{ decrease: item.change.difference < 0 }">
                {{ signed(item.change.difference) }} ({{ Number(item.change.percentage.toFixed(1)) }}%)
              </p>
            </div>
          </article>
        </section>
        <div class="detail-grid">
          <section class="widget active-candidates">
            <h2>{{ $t('dashboard.activeCandidates') }} ({{ data.active_applications }})</h2>
            <div v-for="stage in data.stages" :key="stage.name" class="stage">
              <div class="stage-label"><span>{{ stage.name }}</span><span>{{ stage.count }} ({{ progress(stage.count) }}%)</span></div>
              <el-progress :percentage="progress(stage.count)" :show-text="false" />
            </div>
          </section>
          <section class="widget concluded-candidates">
            <h2>{{ $t('dashboard.concludedCandidates') }}</h2>
            <div class="concluded-content">
              <div v-if="concludedChart" class="concluded-chart" :style="{ background: concludedChart }" aria-hidden="true"></div>
              <div v-for="item in concluded" :key="item.label" class="concluded-row">
                <span class="concluded-label">
                  <span class="concluded-color" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
                  {{ $t(item.label) }}
                </span>
                <strong>{{ item.count }}</strong>
              </div>
            </div>
          </section>
        </div>
        <div class="evaluation-grid">
          <section class="widget evaluations-widget">
            <h2>{{ $t('candidatePipeline.evaluations') }} ({{ evaluationTotal }})</h2>
            <div v-for="item in evaluations" :key="item.label" class="evaluation-bar-row">
              <div class="stage-label"><span>{{ $t(item.label) }}</span><strong>{{ item.count }}</strong></div>
              <div class="evaluation-bar-track" aria-hidden="true">
                <div class="evaluation-bar" :style="{ width: `${evaluationBarWidth(item.count)}%`, backgroundColor: item.color }"></div>
              </div>
            </div>
          </section>
          <section class="widget my-interviews-widget">
            <h2>{{ $t('myInterviews.title') }}</h2>
            <div class="concluded-content">
              <div v-for="item in myInterviews" :key="item.label" class="concluded-row">
                <span :style="{ color: item.count > 0 ? item.color : undefined }">{{ $t(item.label) }}</span><strong>{{ item.count }}</strong>
              </div>
            </div>
          </section>
        </div>
      </template>
    </div>
  </EspMain>
</template>

<script setup lang="ts">
import { getHraDashboard, getRecruiterDashboard, getHiringManagerDashboard, getStatisticsPeriods, type DashboardData, type EvaluationCounts, type StatisticsPeriod } from '@/api/modules/dashboard'
import { UserPermissionEnum } from '@/enums/userPermission'
import { useLocale } from '@/hooks/useLocale'
import { useGlobalStore } from '@/store/modules/global'

const store = useGlobalStore()
const { $t, currentLocale } = useLocale()
const dashboardType = computed(() => store.permissions.includes(UserPermissionEnum.DASHHRA) ? 'hra'
  : store.permissions.includes(UserPermissionEnum.DASHREC) ? 'recruiter'
    : store.permissions.includes(UserPermissionEnum.DASHHM) ? 'hiringManager' : null)
const period = ref(1)
const periods = ref<StatisticsPeriod[]>([])
const data = ref<DashboardData | null>(null)
const loading = ref(false)
const error = ref(false)
let requestId = 0

const summary = computed(() => data.value ? [
  { label: 'dashboard.newJobs', count: data.value.new_jobs.count, change: data.value.new_jobs },
  { label: 'dashboard.activeJobs', count: data.value.active_jobs, change: null },
  { label: 'dashboard.closedJobs', count: data.value.closed_jobs.count, change: data.value.closed_jobs },
  { label: 'dashboard.newCandidates', count: data.value.new_candidates.count, change: data.value.new_candidates }
] : [])
const rejectedColor = '#d95b66'
const concluded = computed(() => data.value ? [
  { label: 'dashboard.rejected', count: data.value.rejected, color: rejectedColor },
  { label: 'dashboard.offerCancelled', count: data.value.offer_cancelled, color: '#e9a23b' },
  { label: 'dashboard.notJoined', count: data.value.not_joined, color: '#7f8fb0' },
  { label: 'dashboard.onboarded', count: data.value.onboarded, color: '#38a383' }
] : [])
const evaluationItems = (counts: EvaluationCounts) => [
  { label: 'dashboardEvaluation.completed', count: counts.completed, color: 'var(--el-color-primary)' },
  { label: 'dashboardEvaluation.scheduled', count: counts.scheduled, color: '#f2c94c' },
  { label: 'dashboardEvaluation.pendingSchedules', count: counts.pending_schedules, color: rejectedColor },
  { label: 'dashboardEvaluation.awaitingFeedback', count: counts.awaiting_feedback, color: rejectedColor },
  { label: 'dashboardEvaluation.pendingHiringDecision', count: counts.pending_hiring_decision, color: rejectedColor }
]
const evaluations = computed(() => data.value ? evaluationItems(data.value.evaluations) : [])
const myInterviews = computed(() => data.value ? evaluationItems(data.value.my_interviews) : [])
const evaluationTotal = computed(() => evaluations.value.reduce((sum, item) => sum + item.count, 0))
const evaluationBarWidth = (count: number) => {
  const maximum = Math.max(0, ...evaluations.value.map(item => item.count))
  return maximum ? count / maximum * 100 : 0
}
const validEvaluationCounts = (counts: EvaluationCounts | null | undefined) => counts != null &&
  [counts.completed, counts.pending_schedules, counts.scheduled, counts.awaiting_feedback, counts.pending_hiring_decision]
    .every(value => Number.isSafeInteger(value) && value >= 0)
const concludedChart = computed(() => {
  const total = concluded.value.reduce((sum, item) => sum + item.count, 0)
  if (!total) return null
  let start = 0
  const segments = concluded.value.map(item => {
    const end = start + item.count / total * 100
    const segment = `${item.color} ${start}% ${end}%`
    start = end
    return segment
  })
  return `conic-gradient(${segments.join(', ')})`
})
const signed = (value: number) => `${value > 0 ? '+' : ''}${Number(value.toFixed(1))}`
const progress = (count: number) => data.value?.active_applications
  ? Math.round(count * 1000 / data.value.active_applications) / 10 : 0

watch([period, currentLocale, dashboardType], async () => {
  const current = ++requestId
  loading.value = true
  error.value = false
  data.value = null
  try {
    const [options, dashboard] = await Promise.all([
      getStatisticsPeriods(),
      dashboardType.value === 'hra' ? getHraDashboard(period.value)
        : dashboardType.value === 'recruiter' ? getRecruiterDashboard(period.value)
          : dashboardType.value === 'hiringManager' ? getHiringManagerDashboard(period.value) : Promise.resolve(null)
    ])
    if (current !== requestId) return
    if (!options?.success || !Array.isArray(options.result) ||
        (dashboardType.value && (!dashboard?.success || !dashboard.result ||
          !validEvaluationCounts(dashboard.result.evaluations) || !validEvaluationCounts(dashboard.result.my_interviews)))) {
      throw new Error('Invalid dashboard response')
    }
    periods.value = options.result
    data.value = dashboard?.result ?? null
  } catch (cause) {
    if (current !== requestId) return
    console.error('Failed to load dashboard', cause)
    error.value = true
  } finally {
    if (current === requestId) loading.value = false
  }
}, { immediate: true })

onBeforeUnmount(() => { requestId++ })
</script>

<style lang="less" scoped>
.period-control { display: flex; align-items: center; gap: 12px; }
.period-control .el-select { width: 220px; }
.dashboard-content { min-height: 120px; }
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; }
.detail-grid { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 3fr); gap: 20px; margin-top: 14px; }
.evaluation-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-top: 14px; }
.widget { background: white; border: 1px solid #e7eaf0; border-radius: 10px; padding: 24px; }
.widget h2 { margin: 0 0 10px; font-size: 15.5px; font-weight: 600; }
.summary-values { display: flex; align-items: baseline; gap: 12px; }
.summary-values > strong { font-size: 18px; }
.summary-card { padding-top:14px; padding-bottom:14px;}
.summary-card p { color: #16835d; margin: 0; white-space: nowrap; }
.summary-card p.decrease { color: #c14343; }
.stage { margin-top: 18px; }
.stage-label { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.active-candidates { padding-top:14px; padding-bottom:14px;}
.concluded-candidates { display: flex; flex-direction: column; padding-top:14px; padding-bottom:14px;}
.concluded-content { margin: auto 0; }
.concluded-chart { width: 112px; height: 112px; margin: 0 auto 12px; border-radius: 50%; }
.concluded-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #eef0f4; }
.concluded-label { display: flex; align-items: center; gap: 8px; }
.concluded-color { width: 10px; height: 10px; flex: none; border-radius: 50%; }
.concluded-row:last-child { border-bottom: 0; }
.evaluations-widget { padding-top:14px; padding-bottom:14px;}
.evaluation-bar-row { margin-top: 18px; }
.evaluation-bar-track { height: 8px; border-radius: 4px; background: #e9edf4; }
.evaluation-bar { height: 100%; border-radius: inherit; }
.my-interviews-widget { display: flex; flex-direction: column; padding-top:14px; padding-bottom:14px;}
@media (max-width: 1000px) { .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 700px) {
  .summary-grid, .detail-grid, .evaluation-grid { grid-template-columns: 1fr; }
  .detail-grid { grid-auto-rows: 1fr; }
  .period-control { flex-wrap: wrap; }
}
</style>
