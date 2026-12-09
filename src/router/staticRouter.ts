import { RouteRecordRaw } from 'vue-router'
import { ROUTER_403, ROUTER_404, ROUTER_500, ROUTER_ACTIVATE, ROUTER_FORGOT_PASSWORD, ROUTER_HOME, ROUTER_LOGIN, ROUTER_REGISTER } from './routerName'
import { useGlobalStore } from '@/store/modules/global'
/**
 * staticRouter (静态路由)
 */
export const staticRouter: RouteRecordRaw[] = [
  {
    path: '/:boardPath/login',
    name: 'tenant-login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: 'Login', public: true, tenantAuth: true, isHide: true }
  },
  {
    path: '/:boardPath/register',
    name: 'tenant-register',
    component: () => import('@/views/register/index.vue'),
    meta: { title: 'Register', public: true, tenantAuth: true, isHide: true }
  },
  {
    path: '/:boardPath/forgot-password',
    name: 'tenant-forgot-password',
    component: () => import('@/views/forgot-password/index.vue'),
    meta: { title: 'Forgot Password', public: true, tenantAuth: true, isHide: true }
  },
  {
    path: '/:boardPath/activate',
    name: 'tenant-activate',
    component: () => import('@/views/activate/index.vue'),
    meta: { title: 'Activate Account', public: true, tenantAuth: true, isHide: true }
  },
  {
    path: '/:boardPath/accept-invitation',
    name: 'tenant-accept-invitation',
    component: () => import('@/views/accept-invitation/index.vue'),
    meta: { title: 'Accept Invitation', public: true, tenantAuth: true, isHide: true }
  },
  {
    path: '/:boardPath/jobs',
    name: 'public-job-board',
    component: () => import('@/views/publicJobBoard/index.vue'),
    meta: { title: 'Jobs', public: true, isHide: true }
  },
  {
    path: '/:boardPath/jobs/:id',
    name: 'public-job-detail',
    component: () => import('@/views/publicJobBoard/index.vue'),
    meta: { title: 'Job', public: true, isHide: true }
  },
  {
    path: '/:boardPath?/account',
    component: () => import('@/layout/CandidateLayout.vue'),
    meta: { authOnly: true, isHide: true },
    children: [
      { path: 'profile', component: () => import('@/views/account/Profile.vue'), meta: { title: 'Profile' } },
      { path: 'password', component: () => import('@/views/account/Password.vue'), meta: { title: 'Change Password' } }
    ]
  },
  {
    path: '/accept-invitation',
    name: 'accept-invitation',
    component: () => import('@/views/accept-invitation/index.vue'),
    meta: { title: 'Accept Invitation', isHide: true }
  },
  {
    path: ROUTER_LOGIN,
    name: 'login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: 'Login', isHide: true }
  },
  {
    path: `/${ROUTER_REGISTER}`,
    name: ROUTER_REGISTER,
    component: () => import('@/views/register/index.vue'),
    meta: { title: 'Register', isHide: true }
  },
  {
    path: `/${ROUTER_FORGOT_PASSWORD}`,
    name: ROUTER_FORGOT_PASSWORD,
    component: () => import('@/views/forgot-password/index.vue'),
    meta: { title: 'Forgot Password', isHide: true }
  },
  {
    path: `/${ROUTER_ACTIVATE}`,
    name: ROUTER_ACTIVATE,
    component: () => import('@/views/activate/index.vue'),
    meta: { title: 'Activate Account', isHide: true }
  },
  {
    path: '/',
    redirect: () => {
      const globalStore = useGlobalStore()
      return `/${globalStore.defaultUrl || ROUTER_HOME}`
    }
  },
  {
    path: '/layout',
    name: 'layout',
    component: () => import('@/layout/index.vue'),
    redirect: () => {
      const globalStore = useGlobalStore()
      return `/${globalStore.defaultUrl || ROUTER_HOME}`
    },
    children: [
      {
        path: '/:boardPath?/profile',
        name: 'staff-account-profile',
        component: () => import('@/views/account/Profile.vue'),
        meta: { title: 'Profile', authOnly: true, isHide: true }
      },
      {
        path: '/:boardPath?/password',
        name: 'staff-account-password',
        component: () => import('@/views/account/Password.vue'),
        meta: { title: 'Change Password', authOnly: true, isHide: true }
      }
    ]
  }
]

/**
 * errorRouter (错误页面路由)
 */
export const errorRouter = [
  {
    path: `/${ROUTER_403}`,
    name: ROUTER_403,
    component: () => import('@/components/EspErrorMessage/403.vue'),
    meta: {
      key: ROUTER_403,
      isHide: true
    }
  },
  {
    path: `/${ROUTER_404}`,
    name: ROUTER_404,
    component: () => import('@/components/EspErrorMessage/404.vue'),
    meta: {
      key: ROUTER_404,
      isHide: true
    }
  },
  {
    path: `/${ROUTER_500}`,
    name: ROUTER_500,
    component: () => import('@/components/EspErrorMessage/500.vue'),
    meta: {
      key: ROUTER_500,
      isHide: true
    }
  },
  // Resolve refresh page, route warnings
  {
    path: '/:pathMatch(.*)*',
    component: () => import('@/components/EspErrorMessage/404.vue')
  }
]
