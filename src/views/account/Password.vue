<template>
    <main class="account-page">
      <h1 class="profile-header">{{ $t('header.changePassword') }}</h1>
      <el-form ref="formRef" :model="form" label-position="top" @submit.prevent="save">
        <el-form-item :label="$t('account.currentPassword')" prop="current" :rules="requiredRule">
          <el-input v-model="form.current" type="password" show-password autocomplete="current-password" />
        </el-form-item>
        <el-form-item :label="$t('auth.newPassword')" prop="password" :rules="passwordRules">
          <el-input v-model="form.password" type="password" show-password autocomplete="new-password" maxlength="20" />
        </el-form-item>
        <el-form-item :label="$t('auth.confirmPassword')" prop="confirm" :rules="confirmRules">
          <el-input v-model="form.confirm" type="password" show-password autocomplete="new-password" maxlength="20" />
        </el-form-item>
        <el-button class="profile-button" type="primary" native-type="submit" :loading="saving">{{ $t('button.save') }}</el-button>
      </el-form>
    </main>
</template>
<script setup lang="ts">
import type { FormInstance } from 'element-plus'
import http from '@/api'
import { useGlobalStore } from '@/store/modules/global'
import { useLocale } from '@/hooks/useLocale'

const { $t } = useLocale()
const store = useGlobalStore()
const formRef = ref<FormInstance>()
const saving = ref(false)
const form = reactive({ current: '', password: '', confirm: '' })
const requiredRule = [{ required: true, message: $t('auth.passwordRequired'), trigger: 'blur' }]
const passwordRules = [...requiredRule, { min: 8, max: 20, message: $t('account.passwordLength'), trigger: 'blur' }]
const confirmRules = [...requiredRule, { validator: (_: unknown, value: string, callback: (error?: Error) => void) =>
  value === form.password ? callback() : callback(new Error($t('auth.passwordMismatch'))), trigger: 'blur' }]
const save = async () => {
  if (saving.value || !(await formRef.value?.validate().catch(() => false))) return
  saving.value = true
  try {
    const response = await http.post<boolean>('/api/user/me/password', { current_password: form.current, new_password: form.password })
    if (!response?.success) throw new Error('Password update failed')
    ElMessage.success($t('account.passwordSaved'))
    await store.logOut()
  } catch (error) {
    console.error('Failed to change password', error)
    ElMessage.error($t('account.passwordError'))
  } finally { saving.value = false }
}
</script>
<style scoped lang="less">
main { box-sizing: border-box; width: 100%; max-width: 520px; padding: 28px 24px; margin: auto; }
h1 { margin-bottom: 45px; font-size:24px; text-align: center; }
.profile-button { display: block; margin: 50px auto 0; }
</style>
