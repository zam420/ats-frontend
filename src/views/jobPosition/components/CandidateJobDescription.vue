<template>
  <div v-loading="state === 'loading'" class="job-description-tab">
    <div v-if="state === 'error'" role="alert">
      <p>{{ $t('jobPosition.previewJobLoadError') }}</p>
      <el-button @click="load">{{ $t('candidatePipeline.resumePreviewRetry') }}</el-button>
    </div>
    <JobPositionPreview v-else-if="preview" embedded description-only :preview-data="preview"
      :company-name="companyName" :company-logo-url="logoUrl" :published-at="publishedAt" />
  </div>
</template>

<script setup lang="ts">
import { getCandidateJobDescription } from '@/api/modules/candidatePipeline'
import { resolveJobLogoUrl } from '@/api/modules/jobs'
import { WorkLocation } from '@/enums/workLocationEnum'
import type { JobPreview } from '../jobPreview'
import JobPositionPreview from '../JobPositionPreview.vue'

const props = defineProps<{ candidateId: string }>()
const state = ref<'loading' | 'ready' | 'error'>('loading')
const preview = ref<JobPreview>()
const companyName = ref('')
const logoUrl = ref('')
const publishedAt = ref<string | null>(null)
let version = 0

const load = async () => {
  const current = ++version
  state.value = 'loading'
  preview.value = undefined
  try {
    const response = await getCandidateJobDescription(props.candidateId)
    const job = response.result
    if (!response.success || !job || typeof job.title !== 'string' || typeof job.description !== 'string'
      || typeof job.company_name !== 'string' || !Array.isArray(job.work_location)) {
      throw new Error('Invalid job description response')
    }
    const workLocation = job.work_location.map(value => {
      const location = WorkLocation[String(value)]
      if (!location) throw new Error(`Unknown work location: ${value}`)
      return location.name
    })
    if (current !== version) return
    preview.value = {
      title: job.title, description: job.description, employmentType: job.employment_type ?? '',
      workArrangement: job.work_arrangement ?? '', workLocation, screeningDisplayMode: 'description', questions: []
    }
    companyName.value = job.company_name
    publishedAt.value = job.published_at
    logoUrl.value = job.company_logo_url ? resolveJobLogoUrl(job.company_logo_url) : ''
    state.value = 'ready'
  } catch (error) {
    if (current === version) {
      console.error('Failed to load job description', error)
      state.value = 'error'
    }
  }
}

watch(() => props.candidateId, load, { immediate: true })
onBeforeUnmount(() => { version++ })
</script>

<style lang="less" scoped>
.job-description-tab { min-height: 120px; }
.job-description-tab :deep(.job-preview) { width: 100%; padding: 0; }
</style>
