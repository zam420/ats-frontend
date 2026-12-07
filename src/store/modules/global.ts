import { defineStore } from 'pinia'
import { AssemblySizeType, GlobalState, LanguageType } from '@/store/interface'
import piniaPersistConfig from '@/config/piniaPersist'
import { getUserInfoApi } from '@/api/modules/user'
import type User from '@/api/interface/user'
import { logoutApi, refreshApi } from '@/api/modules/auth'
import router, { routerArray } from '@/router'
import { authPath, logoutLoginPath, resolveBrandLandingPath } from '@/router/authRoutes'
import { UserPermissionEnum } from '@/enums/userPermission'
import { ROUTER_DASHBOARD, ROUTER_HOME } from '@/router/routerName'
import type { RouteLocationNormalized } from 'vue-router'
import { useMenuStore } from './menu'
import { getShowMenuList } from '@/utils'
import { broadcastLogout } from '@/utils/authChannel'
import { ElMessage } from 'element-plus'
import i18n from '@/language'

export const useGlobalStore = defineStore({
  id: 'globalStore',
  // 修改默认值之后，需清除 localStorage 数据
  state: (): GlobalState => ({
    accessToken: '', // 用户 token
    email: '', // email of the signed-in user
    activationRequired: false, // true until the account is activated with the emailed code
    loginFailedNum: 0, // 用户登录失败的次数
    userInfo: {}, // 用户信息
    permissions: [],
    roles: [],
    defaultUrl: '', // 跳转链接
    // element 组件大小
    assemblySize: 'default',
    // 当前系统语言
    language: 'en',
    // 折叠菜单
    isCollapse: false,
    // 面包屑导航
    breadcrumb: true,
    // 面包屑导航图标
    breadcrumbIcon: true,
    // 标签页
    tabs: true,
    // 标签页图标
    tabsIcon: true,
    // 页脚
    footer: false,
    // 用户不存在
    isNotExistUser: false,
    isRefresh: 'sm'
  }),
  getters: {},
  actions: {
    // Set token
    setToken(token: string = '') {
      this.accessToken = token
    },
    // Set user information
    setUserInfo(userInfo: any) {
      this.userInfo = userInfo
    },
    // Set component size
    setAssemblySize(assemblySize: AssemblySizeType) {
      this.assemblySize = assemblySize
    },
    // Change language
    updateLanguage(language: LanguageType) {
      this.language = language
    },
    // Set menu collapse
    setCollapse(isCollapse: boolean) {
      this.isCollapse = isCollapse
    },
    // login: store tokens returned by /auth/login or /auth/register
    async login(res: { email?: string; accessToken: string; activationRequired?: boolean }) {
      this.accessToken = `Bearer ${res.accessToken}`
      this.email = res.email ?? ''
      this.activationRequired = !!res.activationRequired
      // Until the account is activated the user only sees the activation page, so skip loading user info
      if (!this.activationRequired) {
        await this.getUserInfo()
      }
    },
    // Get a new access token using the refresh token; throws if the refresh token is rejected
    async refreshAccessToken() {
      const res = await refreshApi()
      this.accessToken = `Bearer ${res.accessToken}`
    },
    // New tab/window: sessionStorage is empty, but the HttpOnly refresh cookie is shared, so use it to sign in silently
    async restoreSession() {
      try {
        const res = await refreshApi()
        this.accessToken = `Bearer ${res.accessToken}`
        this.email = res.email ?? ''
        this.activationRequired = !!res.activationRequired
        return true
      } catch (e) {
        return false
      }
    },
    // Called after a successful activation: the current token still says "deactivated", so get a fresh one
    async onActivated() {
      const res = await refreshApi()
      this.accessToken = `Bearer ${res.accessToken}`
      this.activationRequired = false
      await this.getUserInfo()
    },
    async resolveAuthLandingPath(route: Pick<RouteLocationNormalized, 'meta' | 'params'>) {
      if (!this.userInfo?.id || typeof this.userInfo.cdt !== 'boolean' || typeof this.userInfo.path !== 'string')
        await this.getUserInfo()
      return resolveBrandLandingPath(route, this.userInfo.cdt,
        this.permissions.includes(UserPermissionEnum.JPM), this.userInfo.path || null,
        this.permissions.includes(UserPermissionEnum.DASH), `/${this.defaultUrl || ROUTER_HOME}`)
    },
    // logout
    async logOut() {
      const currentRoute = router.currentRoute.value
      let boardPath: string | null = null
      if (logoutLoginPath(currentRoute) === '/login' && this.accessToken && !this.activationRequired) {
        try {
          if (typeof this.userInfo.path !== 'string' || typeof this.userInfo.jb_enabled !== 'boolean')
            await this.getUserInfo()
          boardPath = this.userInfo.jb_enabled ? this.userInfo.path : null
        } catch (e) {
          console.error('Failed to resolve tenant login page on logout', e)
          ElMessage.warning(i18n.global.t('auth.logoutTenantUnavailable'))
        }
      }
      const loginPath = logoutLoginPath(currentRoute, authPath(boardPath, 'login'))
      try {
        await logoutApi()
      } catch (e) {
        console.log(e)
      }
      this.clearUserInfo()
      broadcastLogout(loginPath)
      useMenuStore().setMenuList([])
      router.replace(loginPath)
    },
    // Get user information
    async getUserInfo() {
      this.initMenu()
      const email = this.email
      const res = await getUserInfoApi()
      if (!this.accessToken || this.email !== email) throw new Error('Session changed while loading user information')
      if (!res?.success || !res.result || typeof res.result.path !== 'string'
        || typeof res.result.cdt !== 'boolean' || typeof res.result.jb_enabled !== 'boolean'
        || (!res.result.cdt && (!res.result.sb
          || !['CORE', 'PLUS', 'PRO'].includes(res.result.sb.subscription_tier))))
        throw new Error('Invalid user information response')
      this.initUserInfo(res.result)
      return res
    },
    // Initialize menu
    initMenu() {
      const menuStore = useMenuStore()
      const list: Menu.MenuOptions[] = routerArray as unknown as Menu.MenuOptions[]
      const menuList = getShowMenuList(list, this.permissions)
      this.defaultUrl = menuList.find(item => item.name !== ROUTER_DASHBOARD)?.name ?? menuList[0]?.name ?? ''
      menuStore.setMenuList(menuList)
    },
    // Initialize user information
    initUserInfo(user: User.CurrentUserInfo) {
      this.permissions = user?.permissions ?? []
      this.roles = user?.roles ?? []
      this.initMenu()
      this.userInfo = user
    },
    // Clear user information
    clearUserInfo() {
      this.accessToken = ''
      this.email = ''
      this.activationRequired = false
      this.roles = []
      this.userInfo = {}
    },
    // Compare user information for changes
    compareUserInfo(userInfo: any) {
      const permissionSet = JSON.stringify(this.userInfo?.permissionSet ?? [])
      const newPermissionSet = JSON.stringify(userInfo?.permissionSet ?? [])
      const roleSet = JSON.stringify(this.userInfo?.roleSet ?? [])
      const newRoleSet = JSON.stringify(userInfo?.roleSet ?? [])
      return (
        this.userInfo?.email !== userInfo?.email ||
        permissionSet !== newPermissionSet ||
        roleSet !== newRoleSet
      )
    },
    setIsNotExistUser(isNotExistUser: boolean = false) {
      this.isNotExistUser = isNotExistUser
    },
    setIsRefresh(isRefresh: 'sm' | 'lg') {
      this.isRefresh = isRefresh
    }
  },
  persist: piniaPersistConfig('globalStore')
})
