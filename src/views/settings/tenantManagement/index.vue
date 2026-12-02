<template>
  <EspMain :title="$t('tenantManagement.title')">
    <template #right>
      <ElButton v-if="has(CLNC)" class="btn-primary-gradient" @click="openCreate">
        {{ $t('button.create') }}
      </ElButton>
    </template>
    <EspTable
      v-if="has(CLNS)" ref="table" :columns="columns" :is-set-col="false"
      :page-search="true" :request-api="requestList" :is-front-pagination="false" row-key="id"
    >
      <template #operation="{ row }">
        <template v-if="canEdit(row)">
          <el-tooltip :content="$t('opt.edit')" placement="top">
            <span class="operation-icon"><i class="iconfont icon-edit text-primary-gradient" @click="openEdit(row)" /></span>
          </el-tooltip>
          <el-tooltip :content="$t('opt.inActive')" placement="top">
            <span class="operation-icon"><i class="iconfont icon-inactive text-primary-gradient" @click="deactivate(row)" /></span>
          </el-tooltip>
        </template>
      </template>
    </EspTable>
    <el-alert v-else :title="$t('tenantManagement.noSearchPermission')" type="warning" :closable="false" />

  </EspMain>
</template>

<script setup lang="ts">
import { getTenants, deactivateTenant, type Tenant } from '@/api/modules/tenant'
import { TableColumnTypeEnum } from '@/enums/tableColumnTypeEnum'
import { TableColumnFixedEnum } from '@/enums/tableColumnFixedEnum'
import { UserPermissionEnum } from '@/enums/userPermission'
import { useGlobalStore } from '@/store/modules/global'
import { useLocale } from '@/hooks/useLocale'
import { ROUTER_SETTINGS_TENANT_CREATE, ROUTER_SETTINGS_TENANT_EDIT } from '@/router/routerName'

const { CLNC, CLNE, CLNS, CLNSA } = UserPermissionEnum
const { $t } = useLocale()
const store = useGlobalStore()
const router = useRouter()
const has = (permission: UserPermissionEnum) => store.permissions.includes(permission)
const table = ref()

const columns: Table.ColumnProps[] = [
  { columnType: TableColumnTypeEnum.OPERATION, label: $t('table.operate'), width: 100, fixed: TableColumnFixedEnum.LEFT, isShow: true },
  { prop: 'name', label: $t('tenantManagement.organizationName'), filter: false, sortable: false, minWidth: 180 },
  { prop: 'description', label: $t('tenantManagement.description'), filter: false, sortable: false, minWidth: 240 }
]
const requestList = (params: Record<string, unknown>) => getTenants({
  pageNum: params.page_num, pageSize: params.page_size
})
const canEdit = (row: Tenant) => has(CLNE) && (has(CLNSA) || row.owner_id === store.userInfo?.id)
const openCreate = () => router.push(`/${ROUTER_SETTINGS_TENANT_CREATE}`)
const openEdit = (row: Tenant) => router.push(`/${ROUTER_SETTINGS_TENANT_EDIT}/${encodeURIComponent(row.id)}`)
const deactivate = async (row: Tenant) => {
  try {
    await ElMessageBox.confirm($t('tenantManagement.deactivateConfirm'), $t('opt.inActive'), { type: 'warning' })
  } catch {
    return
  }
  const result = await deactivateTenant(row.id)
  if (result?.success) {
    ElMessage.success($t('tenantManagement.deactivated'))
    table.value?.refresh(null, true)
  }
}
</script>
