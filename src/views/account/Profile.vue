<template>
    <main class="account-page">
      <h1>{{ $t('tenantManagement.profile') }}</h1>
      <el-form ref="formRef" :model="form" label-position="top" @submit.prevent="save">
        <el-form-item :label="$t('auth.email')"><el-input :model-value="email" disabled /></el-form-item>
        <el-form-item :label="$t('auth.firstName')" prop="first_name" :rules="nameRules">
          <el-input v-model="form.first_name" maxlength="50" />
        </el-form-item>
        <el-form-item :label="$t('auth.lastName')" prop="last_name" :rules="nameRules">
          <el-input v-model="form.last_name" maxlength="50" />
        </el-form-item>
        <el-form-item :label="$t('account.phone')" prop="phone" :rules="phoneRules">
          <el-input v-model="form.phone" maxlength="30" />
        </el-form-item>
        <el-button class="profile-button" type="primary" native-type="submit" :loading="saving" :disabled="loading">{{ $t('button.save') }}</el-button>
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
const loading = ref(true)
const saving = ref(false)
const email = ref('')
const form = reactive({ first_name: '', last_name: '', phone: '' })
const nameRules = [{ required: true, whitespace: true, message: $t('form.required'), trigger: 'blur' },
  { validator: (_: unknown, value: string, callback: (error?: Error) => void) => value.trim().length >= 2 ? callback() : callback(new Error($t('auth.nameLength'))), trigger: 'blur' }]
const phoneRules = [{ validator: (_: unknown, value: string, callback: (error?: Error) => void) =>
  !value.trim() || value.trim().length >= 4 ? callback() : callback(new Error($t('account.invalidPhone'))), trigger: 'blur' }]
onMounted(async () => {
  try {
    const response = await http.get<{ first_name: string | null; last_name: string | null; phone: string | null; email: string }>('/api/user/me')
    if (!response?.success || !response.result) throw new Error('Invalid profile response')
    form.first_name = response.result.first_name ?? ''
    form.last_name = response.result.last_name ?? ''
    form.phone = response.result.phone ?? ''
    email.value = response.result.email
    loading.value = false
  } catch (error) {
    console.error('Failed to load profile', error)
    ElMessage.error($t('account.loadError'))
  }
})
const save = async () => {
  if (saving.value || loading.value || !(await formRef.value?.validate().catch(() => false))) return
  saving.value = true
  try {
    const response = await http.post<boolean>('/api/user/me', {
      first_name: form.first_name.trim(), last_name: form.last_name.trim(), phone: form.phone.trim()
    })
    if (!response?.success) throw new Error('Profile save failed')
    await store.getUserInfo()
    ElMessage.success($t('account.saved'))
  } catch (error) {
    console.error('Failed to save profile', error)
    ElMessage.error($t('account.saveError'))
  } finally { saving.value = false }
}
</script>
<style scoped lang="less">
main { box-sizing: border-box; width: 100%; max-width: 520px; padding: 28px 24px; margin: auto; }
h1 { margin-bottom: 45px; font-size:24px; text-align: center; }
.profile-button { display: block; margin: 50px auto 0; }
</style>
