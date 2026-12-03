<template>
  <div class="image-field">
    <label>{{ $t(label) }} <span v-if="required" class="required">*</span> <span class="image-description">{{ $t(description) }}</span></label>
    <img v-if="url" class="image-preview" :class="{ 'header-preview': kind === 'headerLogo', 'job-preview': kind === 'logo' }"
      :src="url" :alt="$t(label)" />
    <el-upload :auto-upload="false" :show-file-list="false" accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
      :disabled="disabled" :on-change="onChange">
      <el-button :disabled="disabled">{{ $t('tenantManagement.uploadImage') }}</el-button>
      <template #tip><div class="el-upload__tip">{{ $t(hint) }}</div></template>
    </el-upload>
    <div v-if="file" class="image-file">
      {{ file.name }}
      <button type="button" class="remove-image" :disabled="disabled" :aria-label="$t('button.delete') + ' ' + $t(label)"
        @click="$emit('remove')"><el-icon><Close /></el-icon></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { UploadFile } from 'element-plus'
import { Close } from '@element-plus/icons-vue'

defineProps<{ kind: string; label: string; description: string; hint: string; url: string; file: File | null; disabled: boolean; required?: boolean; onChange: (file: UploadFile) => void }>()
defineEmits<{ (event: 'remove'): void }>()
</script>

<style lang="less" scoped>
.image-field { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-bottom: 24px; }
.image-description { color: var(--el-text-color-secondary); font-size: 12px; }
.required { color: var(--el-color-danger); }
.image-preview { max-width: min(100%, 500px); max-height: 140px; object-fit: contain; }
.header-preview { max-width: min(100%, 150px); max-height: 45px; }
.job-preview { width: 80px; height: 80px; max-width: 100%; max-height: 80px; }
.image-file { display: flex; align-items: center; gap: 8px; }
.remove-image { border: 0; background: none; cursor: pointer; color: var(--el-text-color-secondary); }
</style>
