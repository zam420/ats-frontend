<template>
  <AuthShell :title="$t('auth.invitationTitle')" center-content>
    <p v-if="state === 'loading'" class="rp-hint" role="status">{{ $t('auth.invitationLoading') }}</p>
    <p v-else-if="state === 'invalid'" class="rp-field__error" role="alert">{{ validationError }}</p>
    <div v-else-if="state === 'unavailable'">
      <p class="rp-field__error" role="alert">{{ $t('auth.invitationUnavailable') }}</p>
      <button class="rp-btn" type="button" @click="validate">{{ $t('auth.invitationRetry') }}</button>
    </div>
    <div v-else-if="state === 'accepted'">
      <p class="rp-hint" role="status">{{ $t('auth.invitationAccepted') }}</p>
      <div class="rp-center"><router-link class="rp-link" :to="authLocation(route, 'login')">{{ $t('auth.backToLogin') }}</router-link></div>
    </div>
    <form v-else @submit.prevent="submit">
      <label class="rp-field">
        <span class="rp-field__label">{{ $t('auth.email') }}</span>
        <input :value="email" disabled />
      </label>
      <label class="rp-field" :class="{ 'is-invalid': error }">
        <span class="rp-field__label">{{ $t('auth.newPassword') }}</span>
        <input v-model="password" type="password" autocomplete="new-password" />
        <span v-if="error" class="rp-field__error" role="alert">{{ error }}</span>
      </label>
      <label class="rp-field">
        <span class="rp-field__label">{{ $t('auth.confirmPassword') }}</span>
        <input v-model="confirmation" type="password" autocomplete="new-password" />
      </label>
      <button class="rp-btn" type="submit" :disabled="submitting">{{ $t('auth.invitationAccept') }}</button>
    </form>
  </AuthShell>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import axios from 'axios'
import { acceptInvitationApi, validateInvitationApi } from '@/api/modules/auth'
import { useGlobalStore } from '@/store/modules/global'
import { showFullScreenLoading, tryHideFullScreenLoading } from '@/config/serviceLoading'
import AuthShell from '@/views/auth-shell/index.vue'
import { authLocation } from '@/router/authRoutes'

const { t } = useI18n()
const route = useRoute()
const store = useGlobalStore()
const state = ref<'loading' | 'invalid' | 'unavailable' | 'ready' | 'accepted'>('loading')
const email = ref('')
const password = ref('')
const confirmation = ref('')
const error = ref('')
const validationError = ref('')
const submitting = ref(false)
const token = window.location.hash.slice(1)
window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)

const validate = async () => {
  state.value = 'loading'
  validationError.value = ''
  showFullScreenLoading()
  try {
    email.value = await validateInvitationApi(token)
    state.value = 'ready'
  } catch (e) {
    if (axios.isAxiosError<{ error?: unknown }>(e) && e.response?.status === 400 &&
        typeof e.response.data?.error === 'string' && e.response.data.error.trim()) {
      validationError.value = e.response.data.error
      state.value = 'invalid'
    } else {
      console.error('Failed to validate invitation', e)
      state.value = 'unavailable'
    }
  } finally {
    tryHideFullScreenLoading()
  }
}
onMounted(validate)

const submit = async () => {
  if (submitting.value) return
  if (!password.value.trim() || password.value.length < 8 || new TextEncoder().encode(password.value).length > 72) {
    error.value = t('auth.invitationPasswordLength')
    return
  }
  if (password.value !== confirmation.value) {
    error.value = t('auth.passwordMismatch')
    return
  }
  error.value = ''
  submitting.value = true
  showFullScreenLoading()
  try {
    await acceptInvitationApi(token, password.value)
    state.value = 'accepted'
    if (store.activationRequired && store.email.toLowerCase() === email.value.toLowerCase()) {
      ElMessage.success(t('auth.invitationAccepted'))
      await store.logOut()
    }
  } catch (e) {
    console.error('Failed to accept invitation', e)
    error.value = axios.isAxiosError(e) && e.response?.status === 400
      ? t('auth.invitationInvalid') : t('auth.invitationUnavailable')
  } finally {
    tryHideFullScreenLoading()
    submitting.value = false
  }
}
</script>
