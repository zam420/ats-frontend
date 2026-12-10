<template>
  <header class="public-header" :class="{ 'has-search': $slots.search }">
    <router-link class="brand" :to="currentBoardPath ? { name: 'public-job-board', params: { boardPath: currentBoardPath } } : '/jobs'">
      <img v-if="logoUrl" :src="logoUrl" :alt="name" :class="{ 'fixed-logo': !boardPath }" @error="logoFailed" />
      <span v-else>{{ name }}</span>
    </router-link>
    <div v-if="$slots.search" class="header-search"><slot name="search" /></div>
    <div class="header-right">
      <nav class="navigation" :aria-label="$t('menu.jobs')">
        <a :href="withBrandPath('/jobs', currentBoardPath)" :class="{ active: !isApplications }" :aria-current="!isApplications ? 'page' : undefined" @click.prevent="navigateJobs">{{ $t('menu.jobs') }}</a>
        <a :href="withBrandPath('/applications', currentBoardPath)" :class="{ active: isApplications }" :aria-current="isApplications ? 'page' : undefined" @click.prevent="navigate('/applications')">{{ $t('menu.applications') }}</a>
      </nav>
      <div class="header-actions">
        <Language collapsed />
        <el-dropdown v-if="signedIn" trigger="hover" :show-timeout="20" @command="command">
          <button class="profile-button" type="button" :aria-label="$t('tenantManagement.profile')">
            <img src="@/assets/imgs/user2.png" alt="" />
          </button>
          <template #dropdown>
            <el-dropdown-menu>
              <div class="profile-name">{{ store.userInfo?.name }}</div>
              <el-dropdown-item command="profile" divided>{{ $t('tenantManagement.profile') }}</el-dropdown-item>
              <el-dropdown-item command="password">{{ $t('header.changePassword') }}</el-dropdown-item>
              <el-dropdown-item command="logout">{{ $t('header.signOut') }}</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <button v-else class="profile-button" type="button" :aria-label="$t('auth.login')" @click="navigate('/account/profile')">
          <img src="@/assets/imgs/user2.png" alt="" />
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus'
import Language from '@/layout/components/Header/components/Language.vue'
import { useGlobalStore } from '@/store/modules/global'
import { useLocale } from '@/hooks/useLocale'
import { ROUTER_APPLICATIONS, ROUTER_APPLICATIONS_DETAIL } from '@/router/routerName'
import { withBrandPath } from '@/router/brandRoutes'

const props = defineProps<{ boardPath?: string; logoUrl?: string; name?: string }>()
const store = useGlobalStore()
const router = useRouter()
const route = useRoute()
const currentBoardPath = computed(() => props.boardPath || (typeof route.params.boardPath === 'string' ? route.params.boardPath : ''))
const { $t } = useLocale()
const isApplications = computed(() => route.name === ROUTER_APPLICATIONS || route.name === ROUTER_APPLICATIONS_DETAIL)
const signedIn = computed(() => !!store.accessToken && !store.activationRequired)
const navigate = (path: string) => router.push(signedIn.value ? path : {
  path: withBrandPath('/login', currentBoardPath.value),
  query: { redirect: path }
})
const navigateJobs = () => {
  void router.push(withBrandPath('/jobs', currentBoardPath.value))
}
const command = (value: string) => {
  if (value === 'profile') void navigate('/account/profile')
  else if (value === 'password') void navigate('/account/password')
  else if (value === 'logout') {
    void ElMessageBox.confirm($t('message.logoutMsg'), $t('message.logoutTitle'), { type: 'warning' })
      .then(() => store.logOut(), () => undefined)
  }
}
const logoFailed = () => {
  console.error('Failed to load job board header logo')
  ElMessage.error($t('tenantManagement.logoLoadError'))
}
</script>

<style scoped lang="less">
.public-header { display: flex; align-items: center; gap: 32px; min-height: 72px; padding: 10px max(24px, calc((100% - 1440px) / 2)); background: white; border-bottom: 1px solid var(--el-border-color); }
.public-header.has-search { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; }
.header-search { width: min(100%, 450px); justify-self: center; }
.brand { flex: 0 0 auto; color: inherit; text-decoration: none; font-weight: 600; }
.brand img { max-width: 150px; max-height: 45px; display: block; }
.brand img.fixed-logo { height: 45px; }
.header-right { display: flex; align-items: center; gap: 32px; margin-left: auto; }
.navigation { display: flex; gap: 24px; }
.navigation a { color: var(--el-text-color-primary); text-decoration: none; font-size: 16px; font-weight: 600; padding: 8px 0; border-bottom: 2px solid transparent; }
.navigation a:hover, .navigation a.active { color: var(--el-color-primary); }
.navigation a.active { border-bottom-color: var(--el-color-primary); }
.header-actions { display: flex; align-items: center; gap: 18px; }
.header-actions :deep(.locale-selector) { padding: 0; }
.profile-button { padding: 0; border: 0; background: none; cursor: pointer; }
.profile-button:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: 2px; }
.profile-button:hover { outline: none; }
.profile-button img { display: block; width: 35px; height: 35px; }
.profile-name { padding: 5px 16px; font-weight: 600; cursor: default; }
@media (max-width: 1000px) {
  .public-header.has-search { grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; }
}
@media (max-width: 600px) {
  .public-header { gap: 14px; padding: 10px 12px; flex-wrap: wrap; }
  .header-right { gap: 14px; }
  .navigation { gap: 12px; }
  .brand img { max-width: 100px; }
  .has-search .header-right { gap: 8px; }
  .has-search .header-actions { gap: 8px; }
  .has-search .navigation { gap: 8px; }
  .has-search .navigation a { font-size: 13px; }
  .has-search .brand img { max-width: 70px; }
  .has-search .brand img.fixed-logo { width: 70px; height: auto; }
}
</style>
