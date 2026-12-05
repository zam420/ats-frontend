<template>
  <AuthShell :title="$t('auth.activateTitle')" center-content>
    <form novalidate @submit.prevent="submit">
      <p class="rp-hint">{{ $t('auth.activateHint', { email: globalStore.email }) }}</p>
      <label class="rp-field" :class="{ 'is-invalid': error }">
        <span class="rp-field__label">{{ $t('auth.activationCode') }}</span>
        <input v-model="form.activationCode" autocomplete="one-time-code" />
        <span v-if="error" class="rp-field__error">{{ error }}</span>
      </label>
      <button type="submit" class="rp-btn" :disabled="loading">{{ $t('auth.activate') }}</button>
      <div class="rp-center">
        <a class="rp-link" href="javascript:;" @click="logout">{{ $t('auth.logout') }}</a>
      </div>
    </form>
  </AuthShell>
</template>

<script setup lang="ts" name="activate">
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { activateApi } from '@/api/modules/auth'
import { showFullScreenLoading, tryHideFullScreenLoading } from '@/config/serviceLoading'
import { useGlobalStore } from '@/store/modules/global'
import { loginDestination } from '@/router/authRoutes'
import AuthShell from '@/views/auth-shell/index.vue'

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const globalStore = useGlobalStore()

const loading = ref(false)
const form = reactive({ activationCode: '' })
const error = ref('')

const submit = async () => {
  if (loading.value) return
  error.value = form.activationCode.trim() ? '' : t('auth.activationCodeRequired')
  if (error.value) return
  loading.value = true
  showFullScreenLoading()
  try {
    await activateApi(globalStore.email, form.activationCode.trim())
    await globalStore.onActivated()
    ElMessage.success(t('auth.activateSuccess'))
    const hasRedirect = typeof route.query.redirect === 'string' && !!route.query.redirect
    const landingPath = route.meta.tenantAuth && !hasRedirect
      ? await globalStore.resolveAuthLandingPath(route) : undefined
    router.replace(route.meta.tenantAuth ? loginDestination(route, false, landingPath) : '/')
  } catch (e: any) {
    ElMessage.error(e?.message || t('auth.activateFailed'))
  } finally {
    tryHideFullScreenLoading()
    loading.value = false
  }
}

const logout = async () => {
  if (loading.value) return
  loading.value = true
  showFullScreenLoading()
  try {
    await globalStore.logOut()
  } finally {
    tryHideFullScreenLoading()
    loading.value = false
  }
}
</script>
