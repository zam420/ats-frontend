import { RouteLocationNormalized, RouteLocationRaw, RouteRecordRaw, createRouter, createWebHistory } from 'vue-router'
import { useGlobalStore } from '@/store/modules/global'
import { ROUTER_WHITE_LIST } from '@/config'
import { staticRouter, errorRouter } from '@/router/staticRouter'
import { showNavigationLoading, hideNavigationLoading } from '@/config/serviceLoading'
import { ROUTER_404, ROUTER_ACTIVATE, ROUTER_CANDIDATE_DETAIL, ROUTER_LOGIN, ROUTER_REGISTER } from './routerName'
import { useMenuStore } from '@/store/modules/menu'
import { isHasPermission } from '@/utils'
import { UserPermissionEnum } from '@/enums/userPermission'
import { authLocation, authPath, loginDestination, logoutLoginPath } from './authRoutes'
import { brandRedirect, withBrandPath, withOptionalBrand } from './brandRoutes'
import { clearAuthTabBranding, restorePendingFavicon } from '@/utils/authTabBranding'
import { ElMessage } from 'element-plus'
import i18n from '@/language'

// * 导入所有router
const metaRouters = import.meta.glob('./modules/*.ts', { eager: true })

// * 处理路由表
export let routerArray: RouteRecordRaw[] = []
for (const item of Object.values(metaRouters)) {
  for (const [key, value] of Object.entries(item as RouteRecordRaw)) {
    if (key === 'default') {
      routerArray.push(...value)
    }
  }
  // router.addRoute('layout', item)
}
routerArray = routerArray.sort((a: RouteRecordRaw, b: RouteRecordRaw) => {
  const aIndex = a?.meta?.index ?? -1
  const bIndex = b?.meta?.index ?? -1
  return aIndex < bIndex ? -1 : 1
})

/**
 * @description 📚 路由参数配置简介
 * @param path ==> 菜单路径
 * @param name ==> 菜单别名
 * @param redirect ==> 重定向地址
 * @param component ==> 视图文件路径
 * @param meta ==> 菜单信息
 * @param meta.icon ==> 菜单图标
 * @param meta.title ==> 菜单标题
 * @param meta.activeMenu ==> 当前路由为详情页时，需要高亮的菜单
 * @param meta.isLink ==> 是否外链
 * @param meta.isHide ==> 是否隐藏
 * @param meta.isFull ==> 是否全屏(示例：数据大屏页面)
 * @param meta.isAffix ==> 是否固定在 tabs nav
 * @param meta.isKeepAlive ==> 是否缓存
 * */
const router = createRouter({
  history: createWebHistory(),
  routes: [...staticRouter, ...errorRouter],
  strict: false,
  scrollBehavior: () => ({ left: 0, top: 0 })
})
routerArray.forEach(item => {
  router.addRoute('layout', withOptionalBrand(item))
})

let sessionRestoreTried = false
const loadingNavigations = new WeakSet<RouteLocationNormalized>()
const finishNavigationLoading = (to: RouteLocationNormalized) => {
  if (loadingNavigations.delete(to)) hideNavigationLoading()
}
const canAccessRoute = (to: RouteLocationNormalized, permission: string) =>
  isHasPermission(permission) || (to.name === ROUTER_CANDIDATE_DETAIL && isHasPermission(UserPermissionEnum.ITVS))

// Goes to the login page, remembering the current page so login can bring the user back to it
export const redirectToLogin = (loginPath?: string) => {
  const current = router.currentRoute.value
  const destination = loginPath ?? logoutLoginPath(current, ROUTER_LOGIN)
  if (current.path === destination) return
  const target = current.fullPath
  router.replace({
    path: destination,
    query: target && target !== '/' ? { redirect: target } : undefined
  })
}

/**
 * @description 路由拦截 beforeEach
 * */
router.beforeEach(async (to, from, next) => {
  const globalStore = useGlobalStore()
  const menuStore = useMenuStore()
  let restoredSession = false
  loadingNavigations.add(to)
  showNavigationLoading()
  const redirect = (path: RouteLocationRaw) => {
    finishNavigationLoading(to)
    next(path)
  }
  const redirectToAuthLanding = async () => {
    try {
      if (restoredSession) await globalStore.getUserInfo()
      const requestedRedirect = typeof to.query.redirect === 'string' ? to.query.redirect : ''
      if (requestedRedirect) {
        const target = router.resolve(requestedRedirect)
        if (target.path === ROUTER_LOGIN || target.path === `/${ROUTER_REGISTER}` || target.path === `/${ROUTER_ACTIVATE}`
          || target.name === 'tenant-login' || target.name === 'tenant-register' || target.name === 'tenant-activate') {
          return redirect(await globalStore.resolveAuthLandingPath(to))
        }
      }
      const landingPath = requestedRedirect ? undefined : await globalStore.resolveAuthLandingPath(to)
      return redirect(loginDestination(to, false, landingPath))
    } catch (error) {
      console.error('Failed to resolve login destination', error)
      ElMessage.error(i18n.global.t('auth.loginFailed'))
      finishNavigationLoading(to)
      return next(false)
    }
  }

  const brandedTarget = globalStore.accessToken && brandRedirect(router, to, from)
  if (brandedTarget) return redirect(brandedTarget)

  // A tab opened without a session tries once to sign in with the shared refresh cookie
  if (!globalStore.accessToken && !sessionRestoreTried) {
    sessionRestoreTried = true
    restoredSession = await globalStore.restoreSession()
  }

  // 2.动态设置标题
  const title = import.meta.env.VITE_GLOB_APP_TITLE
  if (!to.meta.tenantAuth) document.title = to.meta.title ? `${to.meta.title} - ${title}` : title
  const isActivation = to.path === `/${ROUTER_ACTIVATE}` || to.name === 'tenant-activate'
  if (isActivation) {
    if (!globalStore.accessToken) return redirect(authLocation(to, 'login'))
    return globalStore.activationRequired ? next() : redirectToAuthLanding()
  }
  // 4.判断访问页面是否在路由白名单地址(静态路由)中，如果存在直接放行
  if (to.meta.public || ROUTER_WHITE_LIST.includes(to.path)) {
    // Already signed in: skip the login/register pages
    if ((to.path === ROUTER_LOGIN || to.name === 'tenant-login' || to.path === `/${ROUTER_REGISTER}` || to.name === 'tenant-register') && globalStore.accessToken) {
      if (globalStore.activationRequired) return redirect(authLocation(to, 'activate'))
      return to.name === 'tenant-login' || to.path === ROUTER_LOGIN ? redirectToAuthLanding() : redirect('/')
    }
    return next()
  }

  // 5.判断是否有 Token，没有重定向到 login 页面
  if (!globalStore.accessToken) {
    return redirect({
      path: authPath(to.params.boardPath, 'login'),
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : undefined
    })
  }
  // Unactivated accounts can only see the activation page
  if (globalStore.activationRequired) {
    const location = authLocation(from, 'activate')
    location.path = authPath(to.params.boardPath || from.params.boardPath, 'activate')
    return redirect(location)
  }
  if (menuStore.menuList.length === 0) {
    try {
      await globalStore.getUserInfo()
    } catch (e) {
      // Token invalid/expired or user info unavailable: force a fresh login
      globalStore.clearUserInfo()
      return redirect({
        path: authPath(to.params.boardPath, 'login'),
        query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : undefined
      })
    }
    if (globalStore.isNotExistUser) {
      return next(false)
    }
    const permissionCode = to.name === 'ROUTER_SETTINGS_SCREENING_FORMS_CREATE' && to.query.template === '1'
      ? UserPermissionEnum.SQTSA : to.meta.permissionCode as string
    const nextParam = to.meta.authOnly || canAccessRoute(to, permissionCode) ? {
      path: to.path,
      query: to.query,
      hash: to.hash
    } : {
      path: withBrandPath(`/${globalStore.defaultUrl}`, to.params.boardPath)
    }
    redirect(nextParam)
    return
  }
  const permissionCode = to.name === 'ROUTER_SETTINGS_SCREENING_FORMS_CREATE' && to.query.template === '1'
    ? UserPermissionEnum.SQTSA : to.meta.permissionCode as string
  if (!to.meta.authOnly && !canAccessRoute(to, permissionCode)) {
    return redirect({
      path: `/${ROUTER_404}`
    })
  }
  // 6.正常访问页面
  next()
})

router.beforeResolve(async to => {
  const { checkEditAccess } = await import('./editAccess')
  const result = await checkEditAccess(to)
  if (result !== true) finishNavigationLoading(to)
  return result
})

/**
 * @description 路由跳转错误
 * */
router.onError((error, to) => {
  finishNavigationLoading(to)
  console.warn('路由错误', error.message)
})

/**
 * @description 路由跳转结束
 * */
router.afterEach((to, from, failure) => {
  finishNavigationLoading(to)
  if (failure) return
  if (to.meta.tenantAuth) {
    if (!from.meta.tenantAuth || to.path !== from.path) clearAuthTabBranding()
  } else {
    restorePendingFavicon()
  }
})

export default router
