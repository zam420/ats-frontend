<template>
  <div class="header-search-form">
    <el-input v-model="modelValue.title" class="title-search" maxlength="100" clearable
      :placeholder="$t('jobPosition.searchForJob')" :aria-label="$t('jobPosition.searchForJob')"
      @keyup.enter="fields && submitSearch()">
      <template #append>
        <el-button :disabled="!fields" :aria-label="$t('button.search')" @click="submitSearch">
          <el-icon><Search /></el-icon>
        </el-button>
      </template>
    </el-input>
    <span ref="filterContainer" class="filter-container">
      <el-popover :visible="filtersVisible" placement="bottom-end" width="min(660px, calc(100vw - 24px))"
        :popper-style="{ padding: '24px' }" :teleported="false">
        <JobSearchFilters :model-value="modelValue" :fields="fields" :show-status="false" :date-applied="dateApplied" :show-job-category="showJobCategory" hide-title within-popover
          @search="submitSearch" @reset="reset" />
        <template #reference>
          <el-button class="filter-button" :aria-label="$t('jobPosition.filter')" :title="$t('jobPosition.filter')"
            :aria-expanded="filtersVisible" @click="filtersVisible = !filtersVisible">
            <el-icon><Filter /></el-icon>
          </el-button>
        </template>
      </el-popover>
    </span>
  </div>
</template>

<script setup lang="ts">
import { Filter, Search } from '@element-plus/icons-vue'
import { onClickOutside } from '@vueuse/core'
import type JobPosition from '@/api/interface/jobPosition'
import JobSearchFilters from '@/views/jobPosition/components/JobSearchFilters.vue'

defineProps<{ modelValue: JobPosition.JobSearch; fields?: JobPosition.JobSearchFields; dateApplied?: boolean; showJobCategory?: boolean }>()
const emit = defineEmits<{ (event: 'search'): void; (event: 'reset'): void }>()
const filtersVisible = ref(false)
const filterContainer = ref<HTMLElement>()
onClickOutside(filterContainer, () => { filtersVisible.value = false })
const submitSearch = () => { filtersVisible.value = false; emit('search') }
const reset = () => { filtersVisible.value = false; emit('reset') }
</script>

<style lang="less" scoped>
.header-search-form { display: flex; align-items: center; gap: 8px; width: 100%; max-width: 450px; }
.title-search { --esp-input-height: 40px; min-width: 0; }
.title-search :deep(.el-input__wrapper) { border-radius: 21px 0 0 21px; }
.title-search :deep(.el-input-group__append) { border-radius: 0 21px 21px 0; }
.title-search :deep(.el-input__inner), .title-search :deep(.el-input__inner::placeholder) { font-size: 13.5px; font-weight: 500; }
.header-search-form :deep(.filter-button), .title-search :deep(.el-input-group__append .el-button) { width: 36px; min-width: 36px !important; padding: 8px; }
.header-search-form :deep(.filter-button) { height: 38px !important; flex: 0 0 auto; }
.header-search-form :deep(.filter-button .el-icon) { font-size: 15px; color: grey; }
.filter-container { flex: 0 0 auto; }
.header-search-form :deep(.job-search) { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 10px; row-gap: 25px; margin: 0; }
.header-search-form :deep(.job-search-actions) { justify-content: flex-end; }
</style>
