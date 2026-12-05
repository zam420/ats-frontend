<template>
  <EspMain :title="$t('title.userManagement')">
    <div v-if="isTenantAdmin" class="company-selector">
      <label for="user-management-company">{{ $t('userManagement.selectTenant') }}</label>
      <el-select id="user-management-company" v-model="selectedTenant" :disabled="inviteVisible || lockDialogVisible"
        :placeholder="$t('userManagement.selectTenant')" filterable>
        <el-option v-for="tenant in tenants" :key="tenant.id" :label="tenant.name" :value="tenant.id" />
      </el-select>
    </div>
    <EspTable
      v-if="!isTenantAdmin || selectedTenant"
      :key="selectedTenant"
      ref="espTable"
      :columns="state.userTableData"
      :is-set-col="false"
      :page-search="true"
      :tabs="tabs"
      :active-tab="currentTab"
      :request-api="requestList"
      :initParam="initParam"
      :selectable="activeSelected"
      :isFrontPagination="false"
      row-key="id"
      @tab-change="onTabChange"
    >
      <template #header>
        <ElButton @click="showCreate" class="btn-primary-gradient">{{
          $t('userManagement.invite')
        }}</ElButton>
      </template>
      <template #status="{ row }">
        {{ $t(getUserStatusLabel(row)) }}
        <el-tooltip v-if="row.locked && row.lock_reason?.trim()" :content="`${$t('userManagement.lockReasonLabel')}: ${row.lock_reason}`"
          placement="top" popper-class="user-lock-reason-tooltip">
          <button type="button" class="lock-reason-icon" :aria-label="$t('userManagement.lockReasonLabel')">
            <el-icon><InfoFilled /></el-icon>
          </button>
        </el-tooltip>
      </template>
      <template #role="{ row }">
        {{ roleNames[row.role] ?? '' }}
      </template>
      <template #join_date="{ row }">
        {{ formatJoinDate(row.join_date) }}
      </template>
      <template #operation="{ row }">
        <div class="user-operations">
          <el-tooltip :content="$t('opt.edit')" placement="top">
            <button type="button" class="user-operation" :aria-label="$t('opt.edit')"
              :disabled="row.deactivated && !row.invitation_pending" @click="showEdit(row)">
              <i class="iconfont icon-edit text-primary-gradient"></i>
            </button>
          </el-tooltip>
          <el-tooltip :content="row.locked ? $t('userManagement.unlock') : $t('userManagement.lock')" placement="top">
            <button type="button" class="user-operation"
              :aria-label="row.locked ? $t('userManagement.unlock') : $t('userManagement.lock')"
              @click="showLockDialog(row)">
              <el-icon class="text-primary-gradient"><Unlock v-if="row.locked" /><Lock v-else /></el-icon>
            </button>
          </el-tooltip>
          <el-tooltip v-if="row.invitation_pending && row.deactivated && !row.locked"
            :content="$t('userManagement.resend')" placement="top">
            <button type="button" class="user-operation" :aria-label="$t('userManagement.resend')"
              :disabled="resending" @click="resend(row)">
              <i class="iconfont icon-send text-primary-gradient"></i>
            </button>
          </el-tooltip>
        </div>
      </template>
    </EspTable>
    <el-dialog v-model="lockDialogVisible" :title="$t(lockTarget?.locked ? 'userManagement.unlock' : 'userManagement.lock')"
      width="520px" :close-on-click-modal="!locking" :show-close="!locking" :close-on-press-escape="!locking">
      <p>{{ $t(lockTarget?.locked ? 'userManagement.unlockConfirm' : 'userManagement.lockConfirm', { name: lockTarget?.name }) }}</p>
      <el-form v-if="!lockTarget?.locked" label-position="top">
        <el-form-item :label="$t('userManagement.lockReason')">
          <el-input v-model="lockReason" type="textarea" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="locking" @click="lockDialogVisible = false">{{ $t('button.cancel') }}</el-button>
        <el-button class="btn-primary-gradient" :loading="locking" @click="submitLock">{{ $t('button.confirm') }}</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="inviteVisible" :title="$t(editingUser ? 'userManagement.editTitle' : 'userManagement.inviteTitle')"
      width="520px" :close-on-click-modal="!submitting" :show-close="!submitting" :close-on-press-escape="!submitting">
      <el-form ref="inviteFormRef" :model="inviteForm" label-position="top" @submit.prevent="submitUserForm">
        <el-form-item :label="$t('userManagement.firstName')" prop="firstName"
          :rules="[{ required: true, whitespace: true, min: 2, max: 50, message: $t('form.required'), trigger: 'blur' }]">
          <el-input v-model="inviteForm.firstName" maxlength="50" />
        </el-form-item>
        <el-form-item :label="$t('userManagement.lastName')" prop="lastName"
          :rules="[{ required: true, whitespace: true, min: 2, max: 50, message: $t('form.required'), trigger: 'blur' }]">
          <el-input v-model="inviteForm.lastName" maxlength="50" />
        </el-form-item>
        <el-form-item :label="$t('userManagement.userEmail')" prop="email"
          :rules="[{ required: true, type: 'email', message: $t('auth.emailInvalid'), trigger: 'blur' }]">
          <el-input v-model="inviteForm.email" maxlength="100" :disabled="!!editingUser" />
        </el-form-item>
        <el-form-item :label="$t('userManagement.role')" prop="role"
          :rules="[{ required: true, message: $t('form.required'), trigger: 'change' }]">
          <el-select v-model="inviteForm.role" style="width: 100%">
            <el-option v-for="role in inviteRoles" :key="role.value" :label="role.label" :value="role.value" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="submitting" @click="inviteVisible = false">{{ $t('button.cancel') }}</el-button>
        <el-button class="btn-primary-gradient" :loading="submitting" @click="submitUserForm">{{ $t('button.confirm') }}</el-button>
      </template>
    </el-dialog>
  </EspMain>
</template>
<script setup lang="ts" name="UserManagement">
import { USERLIST_TABLE, getUserStatusLabel } from './data'
import type { FormInstance } from 'element-plus'
import { InfoFilled, Lock, Unlock } from '@element-plus/icons-vue'
import { cloneDeep } from 'lodash-es'
import moment from 'moment'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { getUserManagementList } from '@/api/modules/common'
import { getTableTabs } from '@/utils'
import { ProjectStatus } from '@/enums/projectStatusEnum'
import { useGlobalStore } from '@/store/modules/global'
import { DATE_TIME_FORMAT_24HOUR } from '@/config'
import User from '@/api/interface/user'
import { getUserRoleOptions, getUserManagementTenants, inviteUser, lockUser, resendInvitation, unlockUser, updateUserManagement } from '@/api/modules/user'
import { getCurrentTenant } from '@/api/modules/tenant'
import type { UserManagementTenant } from '@/api/modules/user'

const { $t } = useLocale()
const espTable = ref()
const globalStore = useGlobalStore()
const isTenantAdmin = computed(() => globalStore.permissions.includes('clnsa'))
const selectedTenant = ref('')
const tenants = ref<UserManagementTenant[]>([])
const inviteVisible = ref(false)
const invitationTenant = ref('')
const submitting = ref(false)
const editingUser = ref<User.ManagementUser | null>(null)
const resending = ref(false)
const lockDialogVisible = ref(false)
const locking = ref(false)
const lockTarget = ref<User.ManagementUser | null>(null)
const lockReason = ref('')
const inviteFormRef = ref<FormInstance>()
const inviteForm = reactive({ firstName: '', lastName: '', email: '', role: '' })
const roleOptions = ref<Form.FormSelect[]>([])
const roleIds = ref<Record<string, number>>({})
const roleNames = ref<Record<number, string>>({})
const roleCodes = ref<Record<number, string>>({})
const inviteRoles = computed(() => roleOptions.value.filter(role => role.value !== 'cdt' && (role.value !== 'sa' || isTenantAdmin.value)))
const requestList = (params: Record<string, unknown>) => getUserManagementList({
  pageNum: params.page_num,
  pageSize: params.page_size,
  status: params.status,
  name: params.name,
  email: params.email,
  role: params.role,
  userStatus: params.user_status,
  joinDate: params.join_date,
  orderBy: params.order_by,
  isAsc: params.order === undefined ? undefined : params.order === 1,
  ...(isTenantAdmin.value ? { tenantId: selectedTenant.value } : {})
})

const tabs = ref<Form.FormSelect[]>([...getTableTabs(ProjectStatus), { label: $t('userManagement.locked'), value: 'locked' }])
const currentTab = usePersistentTab('all', () => tabs.value.map(tab => String(tab.value)))
const initParam = computed<Record<string, any>>(() => ({
  type: 0,
  ...(currentTab.value === 'all' ? {} : { status: currentTab.value })
}))
const onTabChange = (tab: string) => { currentTab.value = tab }
// 列表表单
interface StateObj {
  userTableData: Table.ColumnProps[]
}
const state = reactive<StateObj>({
  userTableData: cloneDeep(USERLIST_TABLE)
})

onMounted(async () => {
  state.userTableData[0].isShow = true
  try {
    const response = await getUserRoleOptions()
    if (!response.success || !response.result) throw new Error('Invalid role list')
    roleIds.value = Object.fromEntries(response.result.map(role => [role.code, role.id]))
    roleNames.value = Object.fromEntries(response.result.map(role => [role.id, role.name]))
    roleCodes.value = Object.fromEntries(response.result.map(role => [role.id, role.code]))
    roleOptions.value = response.result.map(role => ({ label: role.name, value: role.code }))
  } catch (error) {
    console.error('Failed to load roles for user management', error)
  }
  if (isTenantAdmin.value) {
    try {
      const response = await getUserManagementTenants()
      if (!response.success || !response.result) throw new Error('Invalid tenant list')
      tenants.value = response.result
    } catch (error) {
      console.error('Failed to load tenants for user management', error)
      ElMessage.error($t('userManagement.tenantLoadError'))
      return
    }
    try {
      const response = await getCurrentTenant()
      const currentTenantId = response.result?.id
      if (!response.success || !currentTenantId || !tenants.value.some(tenant => tenant.id === currentTenantId)) {
        throw new Error('Current tenant is not available in the company list')
      }
      if (!selectedTenant.value) selectedTenant.value = currentTenantId
    } catch (error) {
      console.error('Failed to select current tenant for user management', error)
      ElMessage.error($t('userManagement.currentTenantLoadError'))
    }
  }
})

const showLockDialog = (row: User.ManagementUser) => {
  lockTarget.value = row
  lockReason.value = ''
  lockDialogVisible.value = true
}

const submitLock = async () => {
  if (locking.value || !lockTarget.value) return
  const target = lockTarget.value
  locking.value = true
  try {
    const response = target.locked
      ? await unlockUser(target.id)
      : await lockUser({ id: target.id, reason: lockReason.value.trim() || undefined })
    if (!response.success) throw new Error('User lock operation failed')
    lockDialogVisible.value = false
    ElMessage.success($t(target.locked ? 'userManagement.unlockSuccess' : 'userManagement.lockSuccess'))
    refreshTable()
  } catch (error) {
    console.error('Failed to change user lock state', error)
    ElMessage.error($t('userManagement.lockFailed'))
  } finally {
    locking.value = false
  }
}

const formatJoinDate = (date: string | null) => {
  if (!date) return ''
  const parsed = moment(date, moment.ISO_8601, true)
  return parsed.isValid() ? parsed.format(DATE_TIME_FORMAT_24HOUR) : date
}
const activeSelected = (row: User.ManagementUser) => {
  return !row.deactivated || row.invitation_pending
}
const showEdit = (row: User.ManagementUser) => {
  editingUser.value = row
  Object.assign(inviteForm, {
    firstName: row.first_name ?? '',
    lastName: row.last_name ?? '',
    email: row.email,
    role: row.role != null && inviteRoles.value.some(role => role.value === roleCodes.value[row.role as number]) ? roleCodes.value[row.role] : ''
  })
  inviteVisible.value = true
  nextTick(() => inviteFormRef.value?.clearValidate())
}

const showCreate = () => {
  editingUser.value = null
  invitationTenant.value = selectedTenant.value
  Object.assign(inviteForm, { firstName: '', lastName: '', email: '', role: '' })
  inviteVisible.value = true
  nextTick(() => inviteFormRef.value?.clearValidate())
}
const submitUserForm = async () => {
  if (submitting.value || !inviteFormRef.value) return
  const valid = await inviteFormRef.value.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const user = {
      first_name: inviteForm.firstName.trim(),
      last_name: inviteForm.lastName.trim()
    }
    const response = editingUser.value
      ? await updateUserManagement({ ...user, id: editingUser.value.id, role: roleIds.value[inviteForm.role] })
      : await inviteUser({ ...user, email: inviteForm.email.trim(), role: roleIds.value[inviteForm.role], tenant_id: isTenantAdmin.value ? invitationTenant.value : undefined })
    if (!response.success) throw new Error('User operation failed')
    inviteVisible.value = false
    ElMessage.success($t(editingUser.value ? 'userManagement.editSuccess' : 'userManagement.invitationSent'))
    refreshTable()
  } catch (error) {
    console.error('Failed to save user', error)
    ElMessage.error($t(editingUser.value ? 'userManagement.editFailed' : 'userManagement.invitationFailed'))
  } finally {
    submitting.value = false
  }
}
const resend = async (row: User.ManagementUser) => {
  if (resending.value) return
  resending.value = true
  try {
    const response = await resendInvitation(row.id)
    if (!response.success) throw new Error('Invitation resend failed')
    ElMessage.success($t('userManagement.invitationSent'))
  } catch (error) {
    console.error('Failed to resend invitation', error)
    ElMessage.error($t('userManagement.invitationFailed'))
  } finally {
    resending.value = false
  }
}
const refreshTable = () => {
  espTable.value.changeSearch({}, {}, true)
  espTable.value.clearSelection()
}
nextTick(() => {})
</script>
<style lang="less" scoped>
.company-selector {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.company-selector .el-select {
  width: 280px;
  max-width: 100%;
}
:deep(.el-table__header th:first-child),
:deep(.el-table__body td:first-child) {
  padding-left: 4px;
}
.user-operations {
  display: flex;
  align-items: center;
  gap: 4px;
}
.lock-reason-icon {
  display: inline-flex;
  vertical-align: middle;
  margin-left: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-color-info);
  cursor: inherit;
}
:global(.user-lock-reason-tooltip) {
  max-width: 400px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.user-operation {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  font: inherit;
}
.user-operation i {
  font-size: 1.2em;
}
.user-operation:disabled {
  cursor: not-allowed;
  opacity: .3;
}
&:deep(.el-dialog__body) {
  text-align: center;
}
</style>
