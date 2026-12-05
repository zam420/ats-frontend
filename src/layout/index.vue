<template>
  <RouterView v-if="isCandidateJobsPage" v-slot="{ Component }">
    <component :is="Component" :key="isApplicationsPage ? ROUTER_APPLICATIONS : ROUTER_JOBS" />
  </RouterView>
  <ElContainer v-else class="layout">
    <ElAside class="aside-pc-wrap" :class="isCollapse ? 'aside-collapse-wrap' : ''">
      <div
        class="aside-wrap"
        :style="{ width: isCollapse ? COLLAPSE_SM_WIDTH : COLLAPSE_LG_WIDTH }"
      >
        <div class="logo">
          <template v-if="isCollapse">
            <img
              class="logo-img logo-small-img"
              :class="{ 'tenant-favicon': !!sidebarFavicon }"
              :src="sidebarFavicon || platformMark"
              alt="logo"
              @error="imageFailed('favicon')"
            />
          </template>
          <template v-else>
            <img class="logo-img" :src="sidebarLogo || platformLogo" alt="logo" @error="imageFailed('logo')" />
          </template>
        </div>
        <div class="top-actions">
          <Avatar />
          <Notification id="message" />
        </div>
        <ElScrollbar>
          <ElMenu
            :default-active="activeMenu"
            :collapse="isCollapse"
            :ellipsis="false"
            mode="horizontal"
            :unique-opened="true"
            :collapse-transition="false"
          >
            <SubMenu :menu-list="menuList" />
          </ElMenu>
        </ElScrollbar>
        <Language :collapsed="isCollapse" />
        <div
          class="collapse-icon-wrap"
          :class="globalStore.isCollapse ? 'expand' : 'fold'"
          @click="changeCollapse"
          >
          <el-tooltip v-if="globalStore.isCollapse" :content="$t('opt.expand')" placement="top">
            <i
              class="iconfont collapse-icon"
              :class="`icon-${globalStore.isCollapse ? 'expand' : 'fold'}`"
            ></i>
          </el-tooltip>
          <i
            v-else
            class="iconfont collapse-icon"
            :class="`icon-${globalStore.isCollapse ? 'expand' : 'fold'}`"
          ></i>
          <span class="text" v-if="!globalStore.isCollapse">{{ $t('button.packUp') }}</span>
        </div>
      </div>
    </ElAside>
    <ElContainer>
      <!-- <ElHeader>
        <ToolBarLeft />
        <ToolBarRight />
      </ElHeader> -->
      <Main />
    </ElContainer>
    <EspFilePreview />
    <EspDialog />
  </ElContainer>
</template>
<script setup lang="ts" name="LayoutVertical">
import { useGlobalStore } from '@/store/modules/global'
import Main from './components/Main/index.vue'
import SubMenu from './components/Menu/SubMenu.vue'
// import ToolBarLeft from './components/Header/ToolBarLeft.vue'
// import ToolBarRight from './components/Header/ToolBarRight.vue'
import Notification from './components/Header/components/Notification.vue'
import Avatar from './components/Header/components/Avatar.vue'
import Language from './components/Header/components/Language.vue'
import { useMenuStore } from '@/store/modules/menu'
import { COLLAPSE_SM_WIDTH, COLLAPSE_LG_WIDTH } from '@/config'
import { ROUTER_APPLICATIONS, ROUTER_APPLICATIONS_DETAIL, ROUTER_JOBS, ROUTER_JOBS_DETAIL } from '@/router/routerName'
import { unbrandPath } from '@/router/brandRoutes'
import { resolveJobLogoUrl } from '@/api/modules/jobs'
import { useLocale } from '@/hooks/useLocale'
import mittBus from '@/utils/mittBus'
import platformLogo from '@/assets/brand/rp-logo-stacked.svg'
import platformMark from '@/assets/brand/rp-mark.svg'

const route = useRoute()
const isApplicationsPage = computed(() => route.name === ROUTER_APPLICATIONS || route.name === ROUTER_APPLICATIONS_DETAIL)
const isCandidateJobsPage = computed(() => isApplicationsPage.value || route.name === ROUTER_JOBS || route.name === ROUTER_JOBS_DETAIL)
const menuStore = useMenuStore()
const globalStore = useGlobalStore()
const { $t } = useLocale()
const sidebarLogo = ref('')
const sidebarFavicon = ref('')
let refreshingBranding = false
let brandingRefreshPending = false
let disposed = false
const applySidebarBranding = () => {
  sidebarLogo.value = ''
  sidebarFavicon.value = ''
  if (disposed || isCandidateJobsPage.value || !globalStore.accessToken) return
  const branding = globalStore.userInfo?.sb
  if (!branding || globalStore.userInfo.cdt) return
  if (branding.subscription_tier !== 'CORE') {
    sidebarLogo.value = branding.header_logo_url ? resolveJobLogoUrl(branding.header_logo_url) : ''
    sidebarFavicon.value = branding.favicon_url ? resolveJobLogoUrl(branding.favicon_url) : ''
  }
}
const refreshSidebarBranding = async () => {
  if (disposed || isCandidateJobsPage.value || !globalStore.accessToken) return
  if (refreshingBranding) {
    brandingRefreshPending = true
    return
  }
  refreshingBranding = true
  try {
    await globalStore.getUserInfo()
  } catch (error) {
    if (disposed || !globalStore.accessToken) return
    console.error('Failed to load sidebar branding', error)
    ElMessage.error($t('tenantManagement.sidebarBrandingError'))
  } finally {
    refreshingBranding = false
    if (brandingRefreshPending) {
      brandingRefreshPending = false
      void refreshSidebarBranding()
    }
  }
}
const imageFailed = (kind: 'logo' | 'favicon') => {
  const image = kind === 'logo' ? sidebarLogo : sidebarFavicon
  if (!image.value) return
  console.error('Failed to load sidebar branding image', kind)
  image.value = ''
  ElMessage.error($t('tenantManagement.sidebarBrandingError'))
}
watch([() => globalStore.accessToken, isCandidateJobsPage, () => globalStore.userInfo], () => {
  applySidebarBranding()
  if (globalStore.accessToken && !isCandidateJobsPage.value && typeof globalStore.userInfo?.cdt !== 'boolean')
    void refreshSidebarBranding()
}, { immediate: true })
mittBus.on('tenant-branding-updated', refreshSidebarBranding)
onBeforeUnmount(() => { disposed = true; mittBus.off('tenant-branding-updated', refreshSidebarBranding) })
globalStore.initMenu()
const isCollapse = computed(() => globalStore.isCollapse)
const menuList = computed(() => menuStore.menuList)
const activeMenu = computed(
  () => (route?.meta?.activeMenu ? route.meta.activeMenu : unbrandPath(route.path, route.params.boardPath)) as string
)

const changeCollapse = () => {
  globalStore.setCollapse(!globalStore.isCollapse)
}
</script>

<style scoped lang="less">
@import 'index.less';
</style>
