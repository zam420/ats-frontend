<template>
  <div class="candidate-layout">
    <PublicHeader :board-path="boardPath" :name="boardPath ? name : 'ATS'" :logo-url="boardPath ? logoUrl : headerLogo">
      <template #search>
        <slot name="search">
          <JobHeaderSearch :model-value="searchForm" :fields="fields" @search="searchJobs" @reset="resetSearch" />
        </slot>
      </template>
    </PublicHeader>
    <img v-if="bannerUrl" class="candidate-banner" :src="bannerUrl" :alt="name" @error="$emit('banner-error')" />
    <div class="candidate-content"><slot><RouterView /></slot></div>
    <footer v-if="!hideFooter" class="candidate-footer">
      <h1>{{ $t('candidateLayout.poweredBy') }}</h1>
      <img :src="headerLogo" alt="Remote People" />
    </footer>
  </div>
</template>

<script setup lang="ts">
import type JobPosition from '@/api/interface/jobPosition'
import { useLocale } from '@/hooks/useLocale'
import { ROUTER_JOBS } from '@/router/routerName'
import { useCandidateSearchStore } from '@/store/modules/candidateSearch'
import { useGlobalStore } from '@/store/modules/global'
import PublicHeader from '@/views/publicJobBoard/PublicHeader.vue'
import JobHeaderSearch from '@/views/jobs/JobHeaderSearch.vue'
import { copyJobSearch, emptyJobSearch, loadJobSearchFields } from '@/views/jobs/jobSearch'
import headerLogo from '@/assets/imgs/rp-logo-stacked.svg'

defineProps<{ boardPath?: string; logoUrl?: string; bannerUrl?: string; name?: string; hideFooter?: boolean }>()
defineEmits<{ (event: 'banner-error'): void }>()
const slots = useSlots()
const router = useRouter()
const globalStore = useGlobalStore()
const searchStore = useCandidateSearchStore()
const { $t } = useLocale()
const searchForm = reactive(emptyJobSearch())
const fields = ref<JobPosition.JobSearchFields>()
let disposed = false
const searchJobs = async () => {
  searchStore.pending = copyJobSearch(searchForm)
  try {
    const failure = await router.push({ name: ROUTER_JOBS })
    if (failure || ![ROUTER_JOBS, 'public-job-board'].includes(String(router.currentRoute.value.name))) searchStore.pending = null
  } catch (error) {
    searchStore.pending = null
    console.error('Failed to navigate to job search', error)
    ElMessage.error($t('jobPosition.jobsLoadError'))
  }
}
const resetSearch = () => {
  Object.assign(searchForm, emptyJobSearch())
  void searchJobs()
}
onMounted(async () => {
  if (slots.search || !globalStore.permissions.includes('jpsc')) return
  try {
    const result = await loadJobSearchFields()
    if (!disposed) fields.value = result
  } catch (error) {
    console.error('Failed to load job filters', error)
    if (!disposed) ElMessage.error($t('jobPosition.fieldsLoadError'))
  }
})
onBeforeUnmount(() => { disposed = true })
</script>

<style lang="less" scoped>
:global(html:has(.candidate-layout)), :global(#app:has(.candidate-layout)) { min-width: 0; }
.candidate-layout { display: flex; flex-direction: column; min-height: 100vh; background: white; }
.candidate-banner { display: block; width: 100%; max-height: 500px; object-fit: cover; margin-bottom: 0; }
.candidate-content { display: flow-root; flex: 1 0 auto; }
:global(.candidate-content:has(> .account-page)) { display: flex; }
.candidate-footer { border-top: 1px solid var(--el-border-color); padding: 24px; text-align: center; }
.candidate-footer h1 { margin: 0 0 8px; font-size: 20px; }
.candidate-footer img { display: block; width: 100px; max-width: 100%; margin: 0 auto; }
</style>
