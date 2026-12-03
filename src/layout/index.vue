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
              src="@/assets/brand/rp-mark.svg"
              alt="logo"
            />
          </template>
          <template v-else>
            <img class="logo-img" src="@/assets/brand/rp-logo-stacked.svg" alt="logo" />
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

const route = useRoute()
const isApplicationsPage = computed(() => route.name === ROUTER_APPLICATIONS || route.name === ROUTER_APPLICATIONS_DETAIL)
const isCandidateJobsPage = computed(() => isApplicationsPage.value || route.name === ROUTER_JOBS || route.name === ROUTER_JOBS_DETAIL)
const menuStore = useMenuStore()
const globalStore = useGlobalStore()
globalStore.initMenu()
const isCollapse = computed(() => globalStore.isCollapse)
const menuList = computed(() => menuStore.menuList)
const activeMenu = computed(
  () => (route?.meta?.activeMenu ? route.meta.activeMenu : route.path) as string
)

const changeCollapse = () => {
  globalStore.setCollapse(!globalStore.isCollapse)
}
</script>

<style scoped lang="less">
@import 'index.less';
</style>
