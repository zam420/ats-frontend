<template>
  <EspMain :title="$t('title.jobPosition')">
    <template #right>
      <EspButton :permission="UserPermissionEnum.JPC" @click="createJob">
        {{ $t('button.create') }}
      </EspButton>
    </template>
    <EspTable
      ref="espTable"
      :request-api="loadJobPositions"
      :columns="jobColumns"
      :is-front-pagination="false"
      :is-set-col="false"
      :is-custom-header="true"
      :formatTable="initTable"
      :initParam="{}"
    >
      <template #title="{ row }">
        <el-tooltip :content="row.title" :visible="overflowTooltip?.id === row.id && overflowTooltip?.column === 'title'"
          placement="top">
          <router-link class="job-title-link job-cell-text" :to="brandHref(router, jobTitleUrl(row))"
            @mouseenter="showOverflowTooltip($event, row.id, 'title')" @mouseleave="overflowTooltip = null">{{ row.title }}</router-link>
        </el-tooltip>
      </template>
      <template #work_location="{ row }">
        <el-tooltip :content="row.work_location" :visible="overflowTooltip?.id === row.id && overflowTooltip?.column === 'work_location'"
          placement="top">
          <span class="job-cell-text" @mouseenter="showOverflowTooltip($event, row.id, 'work_location')"
            @mouseleave="overflowTooltip = null">{{ row.work_location }}</span>
        </el-tooltip>
      </template>
      <template #application_count="{ row }">
        <template v-if="row.status !== JobStatusEnum.Draft && row.status !== 'DRAFT'">
          {{ row.application_count }}
          <router-link v-if="row.application_count > 0 && typeof row.id === 'string' && row.id.trim()" class="job-title-link application-view-link"
            :to="brandHref(router, { name: ROUTER_CANDIDATE_PIPELINE, params: { jobId: row.id } })">{{ $t('button.view') }}</router-link>
        </template>
      </template>
      <template #status="{ row }">
        <div class="job-status">
          <span class="status-dot" :class="statusColors[row.status]"></span>
          {{ row.status_name }}
        </div>
      </template>
      <template #published_at="{ row }">
        {{ row.published_at ? moment(row.published_at).format(DATE_TIME_FORMAT_24HOUR) : '-' }}
      </template>
      <template #operation="{ row }">
        <el-tooltip :content="$t('jobPosition.previewButton')" placement="top">
          <span class="operation-icon">
            <button type="button" class="preview-icon" :aria-label="$t('jobPosition.previewButton')" @click="showPreview(row.id)">
              <el-icon><View /></el-icon>
            </button>
          </span>
        </el-tooltip>
        <el-tooltip v-if="canEdit(row)" :content="$t('opt.edit')" placement="top">
          <span class="operation-icon">
            <i @click="showEdit(row.id)" class="iconfont icon-edit text-primary-gradient"></i>
          </span>
        </el-tooltip>
        <el-tooltip v-if="canEdit(row)" :content="$t('opt.delete')" placement="top">
          <span class="operation-icon">
            <i @click="showDelete(row)" class="iconfont icon-delete text-primary-gradient"></i>
          </span>
        </el-tooltip>
        <el-tooltip v-if="isOpenStatus(row.status, JobStatusEnum.Published)" :content="$t('jobPosition.copyPublicUrl')" placement="top">
          <span class="operation-icon">
            <button type="button" class="preview-icon" :aria-label="$t('jobPosition.copyPublicUrl')" @click="copyUrl(row)">
              <el-icon><CopyDocument /></el-icon>
            </button>
          </span>
        </el-tooltip>
      </template>
    </EspTable>
  </EspMain>
</template>
<script setup lang="ts" name="JobPositionTable">
import { JOB_POSITION_TABLE } from './data'
import { ROUTER_JOB_POSITION_CREATE, ROUTER_JOB_POSITION_EDIT, ROUTER_JOB_POSITION_VIEW, ROUTER_JOB_POSITION_LIST_PREVIEW, ROUTER_CANDIDATE_PIPELINE } from '@/router/routerName'
import { brandHref } from '@/router/brandRoutes'
import { View, CopyDocument } from '@element-plus/icons-vue'
import { JobStatusEnum } from '@/enums/jobStatusEnum'
import { copyJobPublicUrl, isOpenStatus } from './copyPublicUrl'
import { useLocale } from '@/hooks/useLocale'
import { deactivateJobPosition, getJobFieldsData, getJobPositionList } from '@/api/modules/jobPosition'
import JobPosition from '@/api/interface/jobPosition'
import { WorkLocation } from '@/enums/workLocationEnum'
import { UserPermissionEnum } from '@/enums/userPermission'
import { useGlobalStore } from '@/store/modules/global'
import mittBus from '@/utils/mittBus'
import { DATE_TIME_FORMAT_24HOUR, OPEN_DIALOG } from '@/config'
import moment from 'moment'

const router = useRouter()
const { $t } = useLocale()
const globalStore = useGlobalStore()

const espTable = ref()
const deleting = ref(false)
const overflowTooltip = ref<{ id: string; column: 'title' | 'work_location' } | null>(null)
const showOverflowTooltip = (event: MouseEvent, id: string, column: 'title' | 'work_location') => {
  const element = event.currentTarget
  overflowTooltip.value = element instanceof HTMLElement && element.scrollWidth > element.clientWidth ? { id, column } : null
}
const statusColors: Record<string, string> = {
  0: 'warning',
  1: 'success',
  2: 'default',
  DRAFT: 'warning',
  UNDER_REVIEW: 'warning',
  OPEN: 'success',
  ON_HOLD: 'warning',
  CLOSED: 'default'
}
const canEdit = (row: JobPosition.JobPositionListItem) => {
  const userId = globalStore.userInfo?.id
  return globalStore.permissions.includes(UserPermissionEnum.JPA) ||
    (typeof userId === 'string' && userId.length > 0 && row.owner_id === userId)
}
const jobTitleUrl = (row: JobPosition.JobPositionListItem) => {
  const route = canEdit(row)
    ? ROUTER_JOB_POSITION_EDIT
    : ROUTER_JOB_POSITION_VIEW
  return `/${route}/${encodeURIComponent(row.id)}`
}
let fieldsPromise: Promise<JobPosition.JobFieldsData> | undefined
const jobFields = ref<JobPosition.JobFieldsData>()
const jobColumns = computed(() => {
  const options: Record<string, JobPosition.FieldOption[] | undefined> = {
    employment_type_name: jobFields.value?.employment_types,
    work_arrangement_type_name: jobFields.value?.work_arrangement_types,
    experience_level_type_name: jobFields.value?.experience_level_types,
    job_function_name: jobFields.value?.job_functions,
    status: jobFields.value?.job_status,
    published_at: jobFields.value?.job_posted_date_types
  }
  return JOB_POSITION_TABLE.map(column => {
    const values = column.prop ? options[column.prop] : undefined
    return values ? { ...column, options: values.map(option => ({ value: option.id, label: option.name })) } : column
  })
})
const loadJobPositions = async (params: Record<string, unknown>) => {
  if (!fieldsPromise) {
    fieldsPromise = getJobFieldsData().then(res => {
      if (!res.success || !res.result || !Array.isArray(res.result.employment_types) || !Array.isArray(res.result.work_arrangement_types) || !Array.isArray(res.result.experience_level_types) || !Array.isArray(res.result.job_functions) || !Array.isArray(res.result.job_status) || !Array.isArray(res.result.job_posted_date_types)) {
        ElMessage.error($t('jobPosition.fieldsLoadError'))
        throw new Error(res.message || 'Job filter types are missing')
      }
      return res.result
    }).catch(error => {
      fieldsPromise = undefined
      throw error
    })
  }
  const { page_num, page_size, order_by, order } = params
  const query = {
    pageNum: page_num,
    pageSize: page_size,
    title: params.title,
    applicationCount: params.application_count,
    employmentTypes: params.employment_type_name,
    workArrangementTypes: params.work_arrangement_type_name,
    experienceLevelTypes: params.experience_level_type_name,
    jobFunctions: params.job_function_name,
    workLocations: params.work_location,
    jobStatuses: params.status,
    jobPostedDateType: params.published_at,
    ownerName: params.owner_name,
    ...(order_by ? { orderBy: order_by, isAsc: order === 1 } : {})
  }
  const [positions, fields] = await Promise.all([getJobPositionList(query), fieldsPromise])
  jobFields.value = fields
  return positions
}

const initTable = (tables: JobPosition.JobPositionListItem[]) => {
  if (tables.some(item => typeof item.id !== 'string' || !item.id.trim())) {
    console.error('Job position response contains a missing or invalid ID')
    ElMessage.error($t('jobPosition.jobsLoadError'))
    throw new Error('Job position response contains a missing or invalid ID')
  }
  return tables.map(item => ({
    ...item,
    status_name: jobFields.value?.job_status.find(status => status.id === item.status)?.name ?? String(item.status),
    employment_type_name: jobFields.value?.employment_types.find(type => type.id === item.employment_type)?.name ?? String(item.employment_type),
    work_arrangement_type_name: jobFields.value?.work_arrangement_types.find(type => type.id === item.work_arrangement_type)?.name ?? String(item.work_arrangement_type),
    experience_level_type_name: item.experience_level_type == null ? '' : jobFields.value?.experience_level_types.find(type => type.id === item.experience_level_type)?.name ?? String(item.experience_level_type),
    job_function_name: item.job_function == null ? '' : jobFields.value?.job_functions.find(type => type.id === item.job_function)?.name ?? String(item.job_function),
    work_location: (item.work_location ?? []).map(location => {
      const value = typeof location === 'number' ? location : location.value
      return WorkLocation[value]?.name ?? (typeof location === 'number' ? String(location) : location.name)
    }).join(', ')
  }))
}

// 添加
const createJob = () => {
  router.push({
    path: `/${ROUTER_JOB_POSITION_CREATE}`
  })
}
const showEdit = (id: string | number) => {
  router.push(`/${ROUTER_JOB_POSITION_EDIT}/${encodeURIComponent(id)}`)
}
const showPreview = (id: string) => {
  const href = brandHref(router, `/${ROUTER_JOB_POSITION_LIST_PREVIEW}/${encodeURIComponent(id)}`)
  const page = window.open(href, '_blank')
  if (!page) {
    ElMessage.error($t('jobPosition.previewOpenError'))
    return
  }
  page.opener = null
}
const copyUrl = async (row: JobPosition.JobPositionListItem) => {
  if (await copyJobPublicUrl(row.public_path)) ElMessage.success($t('jobPosition.linkCopied'))
  else ElMessage.error($t('jobPosition.linkCopyError'))
}
const showDelete = (row: JobPosition.JobPositionListItem) => {
  if (deleting.value) return
  mittBus.emit(OPEN_DIALOG, {
    title: $t('jobPosition.deleteTitle'),
    content: $t('jobPosition.deleteConfirm'),
    center: 'center',
    size: 'small',
    showCancelButton: true,
    cancelButtonText: $t('button.cancel'),
    confirmButtonText: $t('button.confirm'),
    confirm: async () => {
      if (deleting.value) return
      deleting.value = true
      try {
        const res = await deactivateJobPosition(row.id)
        if (!res?.success || res.result !== true) {
          ElMessage.error(res?.message || $t('jobPosition.deleteError'))
          return
        }
        ElMessage.success($t('message.deleteSuc'))
        espTable.value?.refresh(undefined, true)
      } catch (error) {
        console.error('Failed to delete job position', error)
        ElMessage.error($t('jobPosition.deleteError'))
      } finally {
        deleting.value = false
      }
    }
  })
}

</script>
<style lang="less" scoped>
.operation-icon {
  i { font-size: 1em; }
  & + .operation-icon { margin-left: .6em; }
}
.preview-icon {
  appearance: none;
  display: inline-flex;
  align-items: center;
  padding: 0;
  margin-bottom:2px;
  border: none;
  background: none;
  box-shadow: none;
  color: var(--el-color-primary);
  cursor: pointer;
  font-size: 14px;
  vertical-align: middle;
}
.job-title-link {
  color: var(--el-color-primary);
  cursor: pointer;
  &:hover { text-decoration: underline; }
}
.application-view-link { margin-left: 8px; }
.job-cell-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.job-status {
  display: inline-flex;
  align-items: center;
  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 8px;
    background-color: var(--color-gray3);
    &.success { background-color: var(--el-color-success-light-2); }
    &.warning { background-color: var(--el-color-warning); }
  }
}
</style>
