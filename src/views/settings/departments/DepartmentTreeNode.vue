<template>
  <div class="node-card" :class="{ 'has-actions': canCreate || (node.id && canEdit) || (!focused && node.children.length) }">
    <!-- <div class="node-type">{{ $t(node.id ? 'departments.nodeType' : 'departments.rootType') }}</div> -->
    <el-tooltip :content="node.name" placement="top">
      <div class="node-name">{{ node.name }}</div>
    </el-tooltip>
    <div v-if="node.children.length" class="node-count">{{ $t('departments.childCount', { count: node.children.length }) }}</div>
    <el-tooltip v-if="node.id && canEdit" :content="$t('departments.delete')" placement="top">
      <button type="button" class="node-action delete" :aria-label="$t('departments.delete')" @click="$emit('delete', node)">
        <el-icon><Delete /></el-icon>
      </button>
    </el-tooltip>
    <el-tooltip v-if="!focused && node.children.length" :content="$t('departments.viewChildren')" placement="top">
      <button type="button" class="node-action down" :aria-label="$t('departments.viewChildren')" @click="$emit('focus', node)">
        <el-icon><ArrowDownBold /></el-icon>
      </button>
    </el-tooltip>
    <el-tooltip v-if="node.id && canEdit" :content="$t('departments.edit')" placement="top">
      <button type="button" class="node-action edit" :aria-label="$t('departments.edit')" @click="$emit('edit', node)">
        <el-icon><Edit /></el-icon>
      </button>
    </el-tooltip>
    <el-tooltip v-if="canCreate" :content="$t('departments.add')" placement="top">
      <button type="button" class="node-action add" :aria-label="$t('departments.add')" @click="$emit('add', node)">
        <el-icon><Plus /></el-icon>
      </button>
    </el-tooltip>
  </div>
</template>

<script setup lang="ts">
import { ArrowDownBold, Delete, Edit, Plus } from '@element-plus/icons-vue'
import type { DepartmentNode } from './tree'

defineProps<{ node: DepartmentNode; focused: boolean; canCreate: boolean; canEdit: boolean }>()
defineEmits<{
  (event: 'focus' | 'add' | 'edit' | 'delete', node: DepartmentNode): void
}>()
</script>

<style lang="less" scoped>
.node-card {
  width: 180px;
  height: 100px;
  box-sizing: border-box;
  padding: 10px;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #fff;
  border-radius: 12px;
  transition: transform .3s;
}
.node-card.has-actions { padding-bottom: 30px; }
.node-card:hover { transform: scale(1.05); z-index: 3; }
.node-type, .node-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-shadow: 0 0 8px #f2f2f2; font-size: 14px; font-weight: 600; }
.node-type { color: var(--el-color-success); line-height: 22px; }
.node-name { color: var(--el-color-primary); line-height: 20px; margin: 0px 5px; }
.node-count { margin-top: 8px; color: var(--el-color-primary-dark-2); font-size: 12px; line-height: 17px; }
.node-action {
  position: absolute;
  bottom: 5px;
  border: 0;
  padding: 0;
  background: none;
  color: var(--el-color-primary);
  font-size: 16px;
  cursor: pointer;
  display: inline-flex;
}
.delete { left: 10px; }
.edit { right: 30px; }
.add { right: 10px; }
.down { left: 78px; font-size: 20px; }
</style>
