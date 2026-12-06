<template>
  <EspMain :title="$t('departments.title')">
    <template #right>
      <el-tree-select v-model="searchValue" :data="searchTree" node-key="value"
        :props="{ value: 'value', label: 'label', children: 'children' }"
        filterable clearable check-strictly :placeholder="$t('departments.search')"
        class="tree-search" @change="search" />
    </template>
    <el-alert v-if="error" :title="$t('departments.loadError')" type="error" :closable="false" />
    <div v-loading="loading" class="chart-container">
      <div v-if="focused" class="chart">
        <el-tooltip v-if="parent" :content="$t('departmentNavigation.viewParent')" placement="top">
          <button class="parent-control" type="button" @click="focus(parent)">
            <el-icon><ArrowUpBold /></el-icon>
            <span>{{ parent.name }}</span>
          </button>
        </el-tooltip>
        <div class="focus-card">
          <DepartmentTreeNode :node="focused" focused :can-create="canCreate" :can-edit="canEdit"
            @focus="focus" @add="openAdd" @edit="openEdit" @delete="remove" />
        </div>
        <div v-if="focused.children.length" class="children-panel">
          <DepartmentTreeNode v-for="node in visibleChildren" :key="node.id" :node="node" :focused="false"
            :can-create="canCreate" :can-edit="canEdit"
            @focus="focus" @add="openAdd" @edit="openEdit" @delete="remove" />
          <button v-if="focused.children.length > 15" class="more-card" type="button" @click="showAll = !showAll">
            {{ $t(showAll ? 'departments.showLess' : 'departments.showMore') }}
          </button>
        </div>
      </div>
    </div>
    <el-dialog v-model="dialogVisible" :title="$t(editing ? 'departments.edit' : 'departments.add')" width="500px" :align-center="!editing"
      :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <el-form label-position="top" @submit.prevent="save">
        <el-form-item :label="$t('departments.name')" required>
          <el-input v-model="form.name" maxlength="100" />
        </el-form-item>
        <el-form-item :label="$t('departments.description')">
          <el-input v-model="form.description" type="textarea" maxlength="300" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="dialogVisible = false">{{ $t('button.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ $t('button.save') }}</el-button>
      </template>
    </el-dialog>
  </EspMain>
</template>

<script setup lang="ts">
import { ArrowUpBold } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { createDepartment, deleteDepartment, getDepartmentBrand, getDepartments, updateDepartment } from '@/api/modules/department'
import { UserPermissionEnum } from '@/enums/userPermission'
import { useGlobalStore } from '@/store/modules/global'
import { useLocale } from '@/hooks/useLocale'
import DepartmentTreeNode from './DepartmentTreeNode.vue'
import { buildDepartmentTree, findDepartmentNode, type DepartmentNode } from './tree'

const { $t } = useLocale()
const store = useGlobalStore()
const canCreate = computed(() => store.permissions.includes(UserPermissionEnum.DPTC))
const canEdit = computed(() => store.permissions.includes(UserPermissionEnum.DPTE) && store.permissions.includes(UserPermissionEnum.DPTA))
const loading = ref(false)
const saving = ref(false)
const error = ref(false)
const tree = ref<DepartmentNode | null>(null)
const focusId = ref('')
const searchValue = ref<string | undefined>()
const showAll = ref(false)
const dialogVisible = ref(false)
const editing = ref(false)
const target = ref<DepartmentNode | null>(null)
const form = reactive({ name: '', description: '' })
const current = computed(() => tree.value ? findDepartmentNode(tree.value, focusId.value) : null)
const focused = computed(() => current.value?.node ?? null)
const parent = computed(() => current.value?.parent ?? null)
const visibleChildren = computed(() => showAll.value ? focused.value?.children ?? [] : focused.value?.children.slice(0, 15) ?? [])
interface SearchNode { value: string; label: string; children: SearchNode[] }
const searchTree = computed(() => {
  const mapNode = (node: DepartmentNode): SearchNode => ({
    value: node.id ? `department:${node.id}` : 'root',
    label: node.name,
    children: node.children.map(mapNode)
  })
  return tree.value ? [mapNode(tree.value)] : []
})

const focus = (node: DepartmentNode) => {
  focusId.value = node.id
  showAll.value = false
}
const search = (value: string | undefined) => {
  if (!tree.value) return
  const id = value?.startsWith('department:') ? value.slice('department:'.length) : ''
  const found = findDepartmentNode(tree.value, id)
  if (found) focus(found.node.children.length ? found.node : found.parent ?? found.node)
}
const load = async () => {
  loading.value = true
  error.value = false
  try {
    const [departments, brand] = await Promise.all([getDepartments(), getDepartmentBrand()])
    if (!departments?.success || !Array.isArray(departments.result) ||
        !brand?.success || typeof brand.result?.name !== 'string') {
      throw new Error('Invalid department or brand response')
    }
    const next = buildDepartmentTree(brand.result.name, departments.result)
    if (!findDepartmentNode(next, focusId.value)) focusId.value = ''
    tree.value = next
  } catch (cause) {
    console.error('Failed to load department hierarchy', cause)
    error.value = true
  } finally {
    loading.value = false
  }
}
const openAdd = (node: DepartmentNode) => {
  target.value = node
  editing.value = false
  Object.assign(form, { name: '', description: '' })
  dialogVisible.value = true
}
const openEdit = (node: DepartmentNode) => {
  target.value = node
  editing.value = true
  Object.assign(form, { name: node.name, description: node.description ?? '' })
  dialogVisible.value = true
}
const save = async () => {
  if (saving.value || !target.value) return
  const name = form.name.trim()
  if (!name) {
    ElMessage.error($t('departments.nameRequired'))
    return
  }
  saving.value = true
  try {
    const payload = { name, description: form.description.trim() || null }
    const response = editing.value
      ? await updateDepartment({ ...payload, id: target.value.id })
      : await createDepartment({ ...payload, parent_id: target.value.id || null })
    if (!response?.success || !response.result?.id) throw new Error('Invalid department save response')
    if (!editing.value) focusId.value = target.value.id
    dialogVisible.value = false
    ElMessage.success($t('departments.saved'))
    await load()
  } catch (cause) {
    console.error('Failed to save department', cause)
    ElMessage.error($t('departments.saveError'))
  } finally {
    saving.value = false
  }
}
const remove = async (node: DepartmentNode) => {
  if (node.children.length) {
    ElMessage.warning($t('departments.hasChildren'))
    return
  }
  try {
    await ElMessageBox.confirm($t('departments.deleteConfirm'), $t('departments.delete'), {
      confirmButtonText: $t('button.confirm'), cancelButtonText: $t('button.cancel'), type: 'warning'
    })
  } catch (reason) {
    if (reason !== 'cancel' && reason !== 'close') {
      console.error('Failed to confirm department deletion', reason)
      ElMessage.error($t('departments.deleteError'))
    }
    return
  }
  try {
    const response = await deleteDepartment(node.id)
    if (!response?.success || response.result !== true) throw new Error('Invalid department deletion response')
    if (node.id === focusId.value && parent.value) focusId.value = parent.value.id
    ElMessage.success($t('departments.deleted'))
    await load()
  } catch (cause) {
    console.error('Failed to delete department', cause)
    ElMessage.error($t('departments.deleteError'))
  }
}

onMounted(load)
</script>

<style lang="less" scoped>
.tree-search { width: 350px; max-width: 100%; }
.chart-container { overflow: auto; min-height: 240px; padding: 45px 20px 30px; }
.chart { min-width: 220px; text-align: center; }
.parent-control {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  border: 0;
  padding: 0 0 12px;
  margin: 0 auto;
  background: none;
  color: var(--el-color-primary-dark-2);
  cursor: pointer;
}
.focus-card {
  display: flex;
  justify-content: center;
  width: 220px;
  margin: 0 auto;
  padding: 10px 15px;
  box-sizing: border-box;
  border-left: 12px solid var(--el-color-primary-dark-2);
  border-radius: 12px;
  background: linear-gradient(to right, #eff5e6, var(--el-color-primary-light-10));
}
.focus-card :deep(.node-card) { border: 2px solid var(--el-color-primary-dark-2); }
.children-panel {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, 180px);
  justify-content: center;
  gap: 20px 24px;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
  margin-top: 40px;
  padding: 20px;
  border-left: 12px solid var(--el-color-primary-dark-2);
  border-radius: 12px;
  background: linear-gradient(to right, #eff5e6, var(--el-color-primary-light-10));
}
.children-panel::before {
  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  height: 40px;
  border-left: 1px solid var(--el-color-primary-dark-2);
}
.more-card {
  width: 180px;
  height: 100px;
  border: 0;
  border-radius: 12px;
  background: #fff;
  color: var(--el-color-primary-dark-2);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}
</style>
