<template>
  <span class="schedule-details">
    <span class="duration"><el-icon><Timer /></el-icon> {{ $t('candidatePipeline.durationMinutes', { count: duration }) }}</span>
    <button type="button" class="copy-icon" :disabled="!location"
      :aria-label="`${$t('candidatePipeline.copyLocation')} ${$t(locationType === 'ONLINE' ? 'candidatePipeline.evaluationLink' : 'candidatePipeline.evaluationLocation')}`"
      @click="copyLocation"><el-icon><CopyDocument /></el-icon></button>
    <el-tooltip placement="top">
      <template #content><span class="location-tooltip">{{ location || '-' }}</span></template>
      <span class="location-label" tabindex="0">{{ $t(locationType === 'ONLINE' ? 'candidatePipeline.evaluationLink' : 'candidatePipeline.evaluationLocation') }}</span>
    </el-tooltip>
  </span>
</template>

<script setup lang="ts">
import { CopyDocument, Timer } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useLocale } from '@/hooks/useLocale'
import { copyText } from '../copyPublicUrl'

const props = defineProps<{ duration: number; locationType: 'ONLINE' | 'ONSITE' | null; location: string | null }>()
const { $t } = useLocale()
const copyLocation = async () => {
  if (!props.location) return
  try {
    if (await copyText(props.location)) ElMessage.success($t('candidatePipeline.locationCopied'))
    else ElMessage.error($t('candidatePipeline.locationCopyError'))
  } catch (error) {
    console.error('Failed to copy evaluation location', error)
    ElMessage.error($t('candidatePipeline.locationCopyError'))
  }
}
</script>

<style lang="less" scoped>
.schedule-details { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-left: 12px; }
.duration { display: inline-flex; align-items: center; gap: 4px; }
.copy-icon { display: inline-flex; align-items: center; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.copy-icon:disabled { opacity: 0.5; cursor: default; }
.copy-icon:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
.location-label { cursor: help; }
.location-tooltip { display: block; max-width: min(500px, 80vw); overflow-wrap: anywhere; white-space: pre-wrap; }
</style>
