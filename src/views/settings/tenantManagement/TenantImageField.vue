<template>
  <div class="image-field">
    <label>{{ $t(label) }} <span v-if="required" class="required">*</span> <span v-if="description" class="image-description">{{ $t(description) }}</span></label>
    <div v-if="url" class="preview-wrap">
      <img class="image-preview" :class="{ 'header-preview': kind === 'headerLogo' || kind === 'menubarLogo' || kind === 'emailHeaderBanner' || kind === 'emailFooterBanner', 'job-preview': kind === 'logo', 'favicon-preview': kind === 'favicon' }"
        :src="url" :alt="$t(label)" />
      <button v-if="clearable" type="button" class="remove-image preview-remove" :disabled="disabled"
        :aria-label="$t('button.delete') + ' ' + $t(label)" @click="$emit('remove')"><el-icon><Close /></el-icon></button>
    </div>
    <el-upload :auto-upload="false" :show-file-list="false" accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
      :disabled="disabled" :on-change="onChange">
      <el-button :disabled="disabled">{{ $t('tenantManagement.uploadImage') }}</el-button>
      <template #tip><div class="el-upload__tip">{{ $t(hint) }}</div></template>
    </el-upload>
    <div v-if="file || (clearable && hasOriginal && !url)" class="image-file">
      {{ file?.name }}
      <button v-if="!clearable || !url" type="button" class="remove-image" :disabled="disabled" :aria-label="$t('button.delete') + ' ' + $t(label)"
        @click="$emit('remove')"><el-icon><Close /></el-icon></button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { UploadFile } from 'element-plus'
import { Close } from '@element-plus/icons-vue'

defineProps<{ kind: string; label: string; description?: string; hint: string; url: string; file: File | null; disabled: boolean; required?: boolean; clearable?: boolean; hasOriginal?: boolean; onChange: (file: UploadFile) => void }>()
defineEmits<{ (event: 'remove'): void }>()
</script>

<style lang="less" scoped>
.image-field { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-bottom: 24px; }
.image-description { color: var(--el-text-color-secondary); font-size: 12px; }
.required { color: var(--el-color-danger); }
.preview-wrap { position: relative; display: inline-flex; max-width: 100%; }
.image-preview { display: block; max-width: min(100%, 500px); max-height: 140px; object-fit: contain; }
.header-preview { max-width: min(100%, 150px); max-height: 45px; }
.job-preview { width: 80px; height: 80px; max-width: 100%; max-height: 80px; }
.favicon-preview { width: 40px; height: 40px; max-width: 100%; }
.image-file { display: flex; align-items: center; gap: 8px; }
.remove-image { border: 0; background: none; cursor: pointer; color: var(--el-text-color-secondary); }
.preview-remove { position: absolute; top: 0; right: 0; display: flex; padding: 2px; border-radius: 50%; background: white; }
</style>
