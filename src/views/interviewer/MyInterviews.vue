<template>
  <main class="interviews-page">
    <header>
      <h1>{{ $t('myInterviews.title') }}</h1>
      <p>{{ $t('myInterviews.subtitle') }}</p>
    </header>
    <section v-loading="loading">
      <el-alert v-if="loadError" :title="$t('myInterviews.loadError')" type="error" :closable="false">
        <el-button size="small" @click="load">{{ $t('myInterviews.retry') }}</el-button>
      </el-alert>
      <el-tabs v-else v-model="activeTab" class="ats-tabs">
        <el-tab-pane name="ongoing" :label="$t('myInterviews.ongoing', { count: ongoing.length })" />
        <el-tab-pane name="past" :label="$t('myInterviews.past', { count: past.length })" />
      </el-tabs>
      <template v-if="!loadError && !loading">
        <el-empty v-if="!visibleInterviews.length" :description="$t(activeTab === 'ongoing' ? 'myInterviews.noOngoing' : 'myInterviews.noPast')" />
        <div v-else class="interview-list">
          <article v-for="interview in visibleInterviews" :key="interview.round_id" class="interview-card">
            <div class="date-tile">
              <span>{{ datePart(interview.scheduled_at, 'month') }}</span>
              <strong>{{ datePart(interview.scheduled_at, 'day') }}</strong>
              <span>{{ datePart(interview.scheduled_at, 'weekday') }}</span>
              <small>{{ datePart(interview.scheduled_at, 'year') }}</small>
            </div>
            <!-- <div class="avatar" aria-hidden="true">{{ initials(interview.candidate_name) }}</div> -->
            <div class="interview-details">
              <h2>{{ interview.candidate_name }}</h2>
              <p><el-icon><Briefcase /></el-icon>{{ interview.job_title }}</p>
              <p class="interview-time">
                <span><el-icon><Clock /></el-icon>{{ interviewTime(interview) }}</span>
                <span v-if="interview.duration_minutes !== null"><el-icon><Timer /></el-icon>{{ $t('myInterviews.duration', { count: interview.duration_minutes }) }}</span>
              </p>
            </div>
            <div class="round-details">
              <p class="round-name">{{ interview.round_name }}</p>
              <p class="status" :class="{ 'status-awaiting-feedback': interview.status === 3, 'status-cancelled': interview.status === 6 }">{{ $t(evaluationEnumKey(interview.status_name)) }}</p>
            </div>
            <div class="interview-actions">
              <el-button @click="openCandidate(interview, false)">{{ $t('myInterviews.viewCandidate') }}</el-button>
              <el-button v-if="interview.status === 3" type="primary" @click="openCandidate(interview, true)">{{ $t('candidatePipeline.submitFeedback') }}</el-button>
            </div>
          </article>
        </div>
      </template>
    </section>
  </main>
</template>

<script setup lang="ts">
import { Briefcase, Clock, Timer } from '@element-plus/icons-vue'
import { getAssignedInterviews, type MyInterview } from '@/api/modules/candidatePipeline'
import { getSelectedLocale } from '@/language/locale'
import { ROUTER_CANDIDATE_DETAIL } from '@/router/routerName'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { evaluationEnumKey } from '@/views/jobPosition/evaluationProgress'

const { $t } = useLocale()
const route = useRoute()
const router = useRouter()
const activeTab = usePersistentTab('ongoing', () => ['ongoing', 'past'])
const interviews = ref<MyInterview[]>([])
const loading = ref(false)
const loadError = ref(false)
let disposed = false

const isPast = (item: MyInterview) => item.feedback_submitted || item.status === 6
const ongoing = computed(() => interviews.value.filter(item => !isPast(item))
  .sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at)))
const past = computed(() => interviews.value.filter(isPast)
  .sort((a, b) => Date.parse(b.scheduled_at) - Date.parse(a.scheduled_at)))
const visibleInterviews = computed(() => activeTab.value === 'ongoing' ? ongoing.value : past.value)
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
const datePart = (value: string, part: 'month' | 'day' | 'weekday' | 'year') =>
  new Intl.DateTimeFormat(getSelectedLocale(), { [part]: part === 'month' || part === 'weekday' ? 'short' : 'numeric' }).format(new Date(value))
const time = (value: Date) => new Intl.DateTimeFormat(getSelectedLocale(), { hour: 'numeric', minute: '2-digit' }).format(value)
const interviewTime = (item: MyInterview) => {
  const start = new Date(item.scheduled_at)
  if (item.duration_minutes === null) return time(start)
  const end = new Date(start.getTime() + item.duration_minutes * 60000)
  return `${time(start)} – ${time(end)}`
}
const openCandidate = (item: MyInterview, evaluation: boolean) => {
  void router.push({ name: ROUTER_CANDIDATE_DETAIL, params: { boardPath: route.params.boardPath, jobId: item.job_id, candidateId: item.candidate_id },
    query: { from: 'interviews', tab: evaluation ? 'evaluations' : 'overview', ...(evaluation ? { feedbackRound: item.round_id } : {}) },
    state: { returnToTab: { path: route.path, tab: activeTab.value } } })
}
const load = async () => {
  loading.value = true
  loadError.value = false
  try {
    const response = await getAssignedInterviews()
    if (!response.success || !Array.isArray(response.result) || response.result.some(item =>
      typeof item.job_id !== 'string' || !item.job_id || typeof item.job_title !== 'string'
      || typeof item.candidate_id !== 'string' || !item.candidate_id || typeof item.candidate_name !== 'string'
      || typeof item.round_id !== 'string' || !item.round_id || typeof item.round_name !== 'string'
      || typeof item.scheduled_at !== 'string' || Number.isNaN(Date.parse(item.scheduled_at))
      || (item.duration_minutes !== null && (!Number.isInteger(item.duration_minutes) || item.duration_minutes <= 0))
      || ![0, 1, 3, 4, 5, 6].includes(item.status) || typeof item.status_name !== 'string' || !item.status_name
      || typeof item.feedback_submitted !== 'boolean')) {
      throw new Error('Invalid interview list')
    }
    if (!disposed) interviews.value = response.result
  } catch (error) {
    if (!disposed) {
      console.error('Failed to load assigned interviews', error)
      loadError.value = true
    }
  } finally {
    if (!disposed) loading.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => { disposed = true })
</script>

<style lang="less" scoped>
.interviews-page { height: 100%; overflow: auto; padding: 2em 1.5em; }
header h1 { font-size: 24px; margin: 0 0 8px; }
header p { color: var(--color-gray2); margin: 0 0 18px; }
.ats-tabs :deep(.el-tabs__header) { margin-bottom: 15px;}
.ats-tabs :deep(.el-tabs__item) { font-size:12px; font-weight: 600;}
.interview-list { display: grid; gap: 14px; }
.interview-card { display: flex; align-items: center; gap: 30px; padding: 20px; border: 1px solid var(--rp-border); border-radius: 8px; background: var(--el-color-white); }
.date-tile { flex: 0 0 90px; display: flex; flex-direction: column; align-items: center; padding: 8px; border-radius: 8px; background: var(--rp-surface-muted); color: var(--rp-dark-green); }
.date-tile strong { font-size: 28px; line-height: 1.1; }
.date-tile small { color: var(--color-gray2); }
.avatar { flex: 0 0 54px; width: 54px; height: 54px; display: grid; place-items: center; border-radius: 50%; background: var(--el-color-primary-light-8); color: var(--rp-dark-green); font-weight: 600; }
.interview-details { flex: 0 1 370px; }
.interview-details h2 { font-size: 18px; margin: 0 0 4px; overflow-wrap: anywhere; }
.interview-details p, .round-details p { display: flex; align-items: center; gap: 8px; margin: 6px 0; overflow-wrap: anywhere; font-weight:500; }
.interview-time { flex-wrap: wrap; }
.interview-time span { display: inline-flex; align-items: center; gap: 8px; }
.round-details { flex: 0 1 350px; }
.round-details .round-name { color: var(--el-color-primary); font-weight: 600; font-size: 15px; }
.round-details .status { color: #166534; font-size: 12px; font-weight: 600; }
.round-details .status-awaiting-feedback { color: #b48201; }
.round-details .status-cancelled { color: var(--el-color-gray2); }
.interview-actions { display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
.interview-actions :deep(.el-button + .el-button) { margin-left: 0 !important; width:140px; }
@media (max-width: 650px) {
  .interview-card { flex-wrap: wrap; gap: 12px; padding: 14px; }
  .date-tile { flex-basis: 60px; }
  .avatar { flex-basis: 40px; width: 40px; height: 40px; }
  .interview-details { flex-basis: calc(100% - 124px); }
  .round-details { flex-basis: 100%; }
  .interview-actions { width: 100%; flex-direction: row; justify-content: flex-end; flex-wrap: wrap; }
}
</style>
