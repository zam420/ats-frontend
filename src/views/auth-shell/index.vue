<template>
  <div class="rp-login">
    <div class="rp-login__left">
      <div class="rp-login__lang">
        <Language :reload-on-change="false" />
      </div>

      <div class="rp-login__form" :class="{ 'rp-login__form--centered': centerContent }">
        <div class="rp-login__brand">
          <img v-if="brandLogo" class="rp-login__tenant-brand" :src="brandLogo" :alt="board?.name" @error="imageFailed('brand')" />
          <template v-else-if="!brandingLoading">
            <img :src="logoMark" alt="Remote People" />
            <span>{{ $t('auth.brandAts') }}</span>
          </template>
        </div>
        <div class="rp-login-content">
          <h1>{{ title }}</h1>
          <p v-if="subtitle" class="rp-login__subtitle">{{ subtitle }}</p>
          <el-alert v-if="brandingError" :title="$t('auth.loginBrandingError')" type="error" :closable="false" />
          <slot />
        </div>
      </div>
    </div>

    <div class="rp-login__right">
      <img v-if="sidebarImage" class="rp-login__sidebar-image" :src="sidebarImage" alt="" @error="imageFailed('sidebar')" />
      <template v-else>
      <div class="rp-login__hero" aria-hidden="true">
        <div
          v-for="c in candidates"
          :key="c.name"
          class="rp-cand"
          :class="[`rp-cand--${c.state}`]"
        >
          <span class="rp-cand__avatar" :style="{ background: c.color }">{{ c.name.charAt(0) }}</span>
          <span>{{ c.name }}</span>
          <span v-if="c.state === 'active' || c.state === 'next'" class="rp-cand__arrow">→</span>
        </div>
      </div>
      <div class="rp-login__promo">
        <h3>{{ $t('auth.referTitle').toUpperCase() }}</h3>
        <p>
          {{ $t('auth.referBodyPre') }} <strong>{{ $t('auth.referBodyBrand') }}</strong>
          {{ $t('auth.referBodyPost') }}
        </p>
        <p class="rp-login__muted">{{ $t('auth.referSpread') }}</p>
        <a class="rp-btn rp-btn--solid" href="https://remotepeople.com" target="_blank" rel="noopener">
          {{ $t('auth.referButton') }}
        </a>
      </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts" name="AuthShell">
import logoMark from '@/assets/brand/rp-mark.svg'
import { useRoute } from 'vue-router'
import { getPublicBoardForAuth, resolveJobLogoUrl, type PublicJobBoard } from '@/api/modules/jobs'
import Language from '@/layout/components/Header/components/Language.vue'

defineProps<{ title: string; subtitle?: string; centerContent?: boolean }>()
const route = useRoute()
const board = ref<PublicJobBoard>()
const brandLogo = ref('')
const sidebarImage = ref('')
const brandingError = ref(false)
const brandingLoading = ref(false)
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
const originalIcon = icon?.getAttribute('href') ?? ''
const originalIconType = icon?.getAttribute('type') ?? ''
const restoreIcon = () => {
  if (!icon) return
  icon.setAttribute('href', originalIcon)
  icon.setAttribute('type', originalIconType)
}
watch([() => route.fullPath, board], () => {
  if (route.meta.tenantAuth && board.value) document.title = `${board.value.name} - Jobs`
})
let brandingVersion = 0
watch([() => route.meta.tenantAuth, () => route.params.boardPath], async ([tenantAuth, path]) => {
  const version = ++brandingVersion
  board.value = undefined
  brandLogo.value = ''
  sidebarImage.value = ''
  brandingError.value = false
  brandingLoading.value = !!tenantAuth && typeof path === 'string' && !!path
  restoreIcon()
  if (!tenantAuth || typeof path !== 'string' || !path) return
  try {
    const response = await getPublicBoardForAuth(path)
    if (!response?.success || !response.result) throw new Error('Invalid tenant authentication branding response')
    if (version !== brandingVersion) return
    board.value = response.result
    brandLogo.value = response.result.menubar_logo_url ? resolveJobLogoUrl(response.result.menubar_logo_url) : ''
    sidebarImage.value = response.result.login_sidebar_url ? resolveJobLogoUrl(response.result.login_sidebar_url) : ''
    if (icon && response.result.favicon_url) {
      icon.removeAttribute('type')
      icon.setAttribute('href', resolveJobLogoUrl(response.result.favicon_url))
    }
  } catch (error) {
    if (version !== brandingVersion) return
    console.error('Failed to load tenant authentication branding', error)
    brandingError.value = true
  } finally {
    if (version === brandingVersion) brandingLoading.value = false
  }
}, { immediate: true })
onBeforeUnmount(() => { brandingVersion++; restoreIcon() })
const imageFailed = (kind: 'brand' | 'sidebar') => {
  console.error('Failed to load tenant authentication image', kind)
  if (kind === 'brand') brandLogo.value = ''
  else sidebarImage.value = ''
  brandingError.value = true
}

// Decorative candidate pipeline shown on the right-hand panel
const candidates = [
  { name: 'Sameer Shah', color: '#6aad1e', state: 'faded' },
  { name: 'Emily Watson', color: '#fc9e62', state: 'idle' },
  { name: 'Lina Chen', color: '#ffffff', state: 'active' },
  { name: 'Darius Walker', color: '#70d4c9', state: 'idle' },
  { name: 'Olivia Smith', color: '#a3e059', state: 'next' },
  { name: 'Liang Chen', color: '#fc8d4a', state: 'idle' },
  { name: 'Rahul Verma', color: '#5c8d7b', state: 'faded' }
]
</script>

<style lang="less" src="./auth-shell.less"></style>
