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
          <slot />
        </div>
      </div>
    </div>

    <div class="rp-login__right">
      <template v-if="!route.meta.tenantAuth || !brandingLoading">
        <img v-if="route.meta.tenantAuth && sidebarImage" class="rp-login__sidebar-image" :src="sidebarImage" alt="" @error="imageFailed('sidebar')" />
        <img v-else class="rp-login__sidebar-image rp-login__default-sidebar-image" :src="defaultSidebarImage" alt="Recruit. Employ. Incorporate. Anywhere." />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts" name="AuthShell">
import logoMark from '@/assets/brand/rp-mark.svg'
import defaultSidebarImage from '@/assets/imgs/auth-sidebar.png'
import { useRoute } from 'vue-router'
import { resolveJobLogoUrl } from '@/api/modules/jobs'
import { getPublicBranding, type PublicBranding } from '@/api/modules/tenant'
import Language from '@/layout/components/Header/components/Language.vue'

defineProps<{ title: string; subtitle?: string; centerContent?: boolean }>()
const route = useRoute()
const board = ref<PublicBranding>()
const brandLogo = ref('')
const sidebarImage = ref('')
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
  brandingLoading.value = !!tenantAuth && typeof path === 'string' && !!path
  restoreIcon()
  if (!tenantAuth || typeof path !== 'string' || !path) return
  try {
    const response = await getPublicBranding(path)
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
  } finally {
    if (version === brandingVersion) brandingLoading.value = false
  }
}, { immediate: true })
onBeforeUnmount(() => { brandingVersion++; restoreIcon() })
const imageFailed = (kind: 'brand' | 'sidebar') => {
  console.error('Failed to load tenant authentication image', kind)
  if (kind === 'brand') brandLogo.value = ''
  else sidebarImage.value = ''
}

</script>

<style lang="less" src="./auth-shell.less"></style>
