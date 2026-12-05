<template>
  <EspMain :title="$t('menu.emailTemplate')">
    <template #right>
      <ElButton v-if="hasEtsa()" class="btn-light" @click="showCreateTemplate">{{
        $t('interviewProcess.createTemplate')
      }}</ElButton>
      <ElButton v-if="hasPermission" @click="showCreate" class="btn-primary-gradient">{{
        $t('button.create')
      }}</ElButton>
    </template>
    <EspTable
      ref="espTable"
      :columns="state.emailTemplateData"
      :is-set-col="false"
      :page-search="true"
      :tabs="tabs"
      :request-api="requestList"
      rowKey="id"
      :initParam="initParam"
      :activeTab="currentTab"
      statusKey="tab"
      :is-front-pagination="false"
      :horizontal-overflow-tooltip="true"
      @tab-change="onTabChange"
    >
      <template #name="{ row }">
        <router-link class="template-name-link" :to="brandHref(router, templateUrl(row))">{{ row.name }}</router-link>
      </template>
      <template #email_template_type="{ row }">
        <span class="template-type-cell">
          <span class="template-type-name" :title="templateTypeName(row)">{{ templateTypeName(row) }}</span>
          <el-tooltip v-if="row.is_default_system_template"
            :content="$t('emailTemplate.currentDefaultForType', { templateType: templateTypeName(row) })"
            placement="top">
            <span class="default-template-icon" role="img" tabindex="0"
              :aria-label="$t('emailTemplate.currentDefaultForType', { templateType: templateTypeName(row) })">
              <el-icon><CircleCheckFilled /></el-icon>
            </span>
          </el-tooltip>
        </span>
      </template>
      <template #plan_type="{ row }">
        {{ $t(planTypeMessageKey(row)) }}
      </template>
      <!-- 表格操作 -->
      <template #operation="{ row }">
        <template v-if="canEdit(row)">
          <el-tooltip :content="$t('opt.edit')" placement="top">
            <span class="operation-icon">
              <i @click="showEdit(row.id)" class="iconfont icon-edit text-primary-gradient"></i>
            </span>
          </el-tooltip>
          <el-tooltip v-if="hasEdit()" :content="$t('opt.delete')" placement="top">
            <span class="operation-icon">
              <i @click="showDelete(row)" class="iconfont icon-delete text-primary-gradient"></i>
            </span>
          </el-tooltip>
        </template>
      </template>
    </EspTable>
  </EspMain>
</template>
<script setup lang="ts">
import { cloneDeep } from 'lodash-es'
import { CircleCheckFilled } from '@element-plus/icons-vue'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import { ResultEnum } from '@/enums/httpEnum'
import { useGlobalStore } from '@/store/modules/global'
import mittBus from '@/utils/mittBus'
import { OPEN_DIALOG } from '@/config'
import { EMAIL_TEMPLATE_TABLE } from './data'
import router from '@/router'
import { brandHref } from '@/router/brandRoutes'
import {
  ROUTER_SETTINGS_EMAIL_TEMPLATE_CREATE,
  ROUTER_SETTINGS_EMAIL_TEMPLATE_EDIT,
  ROUTER_SETTINGS_EMAIL_TEMPLATE_VIEW
} from '@/router/routerName'
import EmailTemplate from '@/api/interface/emailTemplate'
import { UserPermissionEnum } from '@/enums/userPermission'
import {
  getAllEmailTemplates,
  getOwnedEmailTemplates,
  getSharedEmailTemplates,
  getSystemEmailTemplates,
  deleteEmailTemplate
} from '@/api/modules/emailTemplate'
import { planTypeMessageKey } from '@/utils/planType'
import { canEditEmailTemplate } from './access'

const TAB_OWNED = 'owned'
const TAB_SHARED = 'shared'
const TAB_TEMPLATES = 'templates'
const TAB_ALL = 'all_templates'

const espTable = ref()
const globalStore = useGlobalStore()
// 是否有按钮操作权限
const hasPermission = ref(false)
const { $t } = useLocale()
const tabs = ref<Form.FormSelect[]>([
  { label: $t('interviewProcess.owned'), value: TAB_OWNED, count: 0 },
  { label: $t('interviewProcess.shared'), value: TAB_SHARED, count: 0 },
  { label: $t('interviewProcess.systemTemplates'), value: TAB_TEMPLATES, count: 0 },
  { label: $t('interviewProcess.allPlans'), value: TAB_ALL, count: 0 }
])
const currentTab = usePersistentTab(TAB_OWNED, () => tabs.value.map(tab => String(tab.value)))
const onTabChange = (tab: string) => {
  currentTab.value = tab
  showTypeColumn(tab)
}
// The Type column is only relevant on the All tab
const showTypeColumn = (tab: string) => {
  const col = state.emailTemplateData.find(c => c.prop === 'plan_type')
  if (col) col.isShow = tab === TAB_ALL
}
// 列表表单
interface StateObj {
  emailTemplateData: Table.ColumnProps[]
  id: number
}
const state = reactive<StateObj>({
  emailTemplateData: cloneDeep(EMAIL_TEMPLATE_TABLE),
  id: 0
})
const initParam = ref<Record<string, any>>({ tab: currentTab.value })
showTypeColumn(currentTab.value)

// The selected tab decides which backend API is called; the tab key itself is not sent
const requestList = (params: Record<string, any>) => {
  const { tab, ...query } = params
  if (tab === TAB_SHARED) return getSharedEmailTemplates(query)
  if (tab === TAB_TEMPLATES) return getSystemEmailTemplates(query)
  if (tab === TAB_ALL) return getAllEmailTemplates(query)
  return getOwnedEmailTemplates(query)
}

const hasEdit = () => globalStore.permissions.includes(UserPermissionEnum.ETE)
const hasEtsa = () => globalStore.permissions.includes(UserPermissionEnum.ETSA)

const canEdit = (row: EmailTemplate.ListInfo) =>
  canEditEmailTemplate(row, globalStore.userInfo?.id, globalStore.permissions)

const templateUrl = (row: EmailTemplate.ListInfo) => {
  const route = canEdit(row) ? ROUTER_SETTINGS_EMAIL_TEMPLATE_EDIT : ROUTER_SETTINGS_EMAIL_TEMPLATE_VIEW
  return `/${route}/${encodeURIComponent(row.id)}`
}

const templateTypeName = (row: EmailTemplate.ListInfo) =>
  row.email_template_type_name || row.email_template_type || ''

onMounted(() => {
  // 有操作权限才显示表格操作栏
  if (globalStore.permissions.includes(UserPermissionEnum.ETC) || hasEdit() || hasEtsa()) {
    hasPermission.value = globalStore.permissions.includes(UserPermissionEnum.ETC)
    state.emailTemplateData[0].isShow = true
  }
})
// 删除
const showDelete = (row: EmailTemplate.ListInfo) => {
  if (row.id) {
    mittBus.emit(OPEN_DIALOG, {
      title: $t('emailTemplate.deleteTemplateTitle'),
      content: `${$t('message.ques')}${$t('emailTemplate.deleteTemplateMsg')}`,
      center: 'center',
      size: 'small',
      confirm: () => messageConfirm(row)
    })
  }
}

// 消息弹窗
const messageConfirm = (row: EmailTemplate.ListInfo) => {
  deleteEmailTemplate(row.id)
    .then(res => {
      if (res?.code === ResultEnum.SUCCESS) {
        ElMessage.success({ message: $t('message.deleteSuc') })
      } else {
        ElMessage.error({ message: res?.message })
      }
      refreshTable()
    })
    .catch(res => {
      console.log('res?.message: ', res)
    })
}
// 打开编辑页面
const showEdit = (id: string) => {
  router.push({ path: `/${ROUTER_SETTINGS_EMAIL_TEMPLATE_EDIT}/${encodeURIComponent(id)}` })
}
// 打开新增页面
const showCreateTemplate = () => {
  router.push({
    path: `/${ROUTER_SETTINGS_EMAIL_TEMPLATE_CREATE}`,
    query: { template: '1' }
  })
}
const showCreate = () => {
  router.push({
    path: `/${ROUTER_SETTINGS_EMAIL_TEMPLATE_CREATE}`
  })
}
// 刷新表格
const refreshTable = () => {
  espTable.value.refresh(null, true)
}
</script>
<style lang="less" scoped>
.btn-light {
  color: var(--el-color-primary);
}
.template-name-link {
  color: var(--el-color-primary);
  &:hover { text-decoration: underline; }
}
.template-type-cell {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}
.template-type-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.default-template-icon {
  display: inline-flex;
  flex: none;
  color: var(--el-color-success);
  font-size: 16px;
}
</style>
