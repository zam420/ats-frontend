import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'
import * as authRoutes from '../src/router/authRoutes.ts'
import { authBoardPath, authLandingPath, authLocation, authPath, brandJobPath, loginDestination, logoutLoginPath, resolveBrandLandingPath } from '../src/router/authRoutes.ts'

test('auth links preserve the tenant and original redirect', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'acme' }, query: { redirect: '/acme/jobs' } }
  for (const page of ['login', 'register', 'forgot-password', 'activate', 'accept-invitation']) {
    assert.deepEqual(authLocation(tenant, page), { path: `/acme/${page}`, query: { redirect: '/acme/jobs' } })
  }
})

test('generic routes and users without a board use standard auth pages', () => {
  assert.deepEqual(authLocation({ meta: {}, params: { boardPath: 'other' }, query: {} }, 'login'),
    { path: '/login', query: undefined })
  assert.equal(authPath(null, 'login'), '/login')
  assert.equal(authPath('acme', 'login'), '/acme/login')
})

test('only branded authentication routes expose their board path', () => {
  assert.equal(authBoardPath({ meta: { tenantAuth: true }, params: { boardPath: 'acme' } }), 'acme')
  assert.equal(authBoardPath({ meta: {}, params: { boardPath: 'acme' } }), undefined)
  assert.equal(authBoardPath({ meta: { tenantAuth: true }, params: { boardPath: ['acme'] } }), undefined)
  assert.equal(authBoardPath({ meta: { tenantAuth: true }, params: { boardPath: '' } }), undefined)
})

test('logout uses the current brand before the fallback login path', () => {
  assert.equal(logoutLoginPath({ params: { boardPath: 'acme' } }, '/other/login'), '/acme/login')
  assert.equal(logoutLoginPath({ params: { boardPath: 'a b' } }), '/a%20b/login')
  assert.equal(logoutLoginPath({ params: {} }, '/other/login'), '/other/login')
  assert.equal(logoutLoginPath({ params: { boardPath: '' } }), '/login')
  assert.equal(logoutLoginPath({ params: { boardPath: ['acme'] } }), '/login')
})

test('login defaults to the branded jobs page without changing generic login', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'riot' }, query: {} }
  assert.equal(loginDestination(tenant, false), '/riot/jobs')
  assert.equal(authLandingPath(tenant), '/riot/jobs')
  assert.equal(authLandingPath({ ...tenant, params: { boardPath: 'a b' } }), '/a%20b/jobs')
  assert.equal(loginDestination({ meta: {}, params: {}, query: {} }, false), '/')
})

test('login preserves return links and activation', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'riot' }, query: { redirect: '/account/profile?tab=info' } }
  assert.equal(loginDestination(tenant, false), '/account/profile?tab=info')
  assert.deepEqual(loginDestination(tenant, true), {
    path: '/riot/activate', query: { redirect: '/account/profile?tab=info' }
  })
  assert.equal(loginDestination({ ...tenant, query: { redirect: '' } }, false), '/riot/jobs')
  assert.equal(loginDestination({ ...tenant, query: { redirect: ['/jobs'] } }, false), '/riot/jobs')
})

test('staff landing uses their own brand and keeps explicit return links', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'another-brand' }, query: {} }
  assert.equal(brandJobPath('own-brand'), '/own-brand/job')
  assert.equal(brandJobPath(null), '/')
  assert.equal(loginDestination(tenant, false, brandJobPath('own-brand')), '/own-brand/job')
  assert.equal(loginDestination({ ...tenant, query: { redirect: '/settings/brand' } }, false, brandJobPath('own-brand')), '/settings/brand')
})

test('brand landing distinguishes candidates, authorized staff, and staff without job access', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'another-brand' } }
  assert.equal(resolveBrandLandingPath(tenant, true, false, 'own-brand'), '/another-brand/jobs')
  assert.equal(resolveBrandLandingPath(tenant, false, true, 'own-brand'), '/own-brand/job')
  assert.equal(resolveBrandLandingPath(tenant, false, false, 'own-brand'), '/')
  assert.equal(resolveBrandLandingPath({ ...tenant, meta: {} }, false, true, 'own-brand'), '/')
  assert.equal(resolveBrandLandingPath(tenant, false, true, null), '/')
})

test('dashboard landing requires dash permission and preserves explicit redirects', () => {
  const tenant = { meta: { tenantAuth: true }, params: { boardPath: 'another-brand' }, query: {} }
  const generic = { meta: {}, params: {}, query: {} }
  assert.equal(resolveBrandLandingPath(tenant, false, true, 'own brand', true), '/own%20brand/dashboard')
  assert.equal(resolveBrandLandingPath(generic, false, true, 'own-brand', true), '/own-brand/dashboard')
  assert.equal(resolveBrandLandingPath(generic, false, true, 'own brand', true), '/own%20brand/dashboard')
  assert.equal(resolveBrandLandingPath(generic, false, true, '', true), '/dashboard')
  assert.equal(resolveBrandLandingPath(generic, true, true, 'own-brand', true), '/dashboard')
  assert.equal(resolveBrandLandingPath(tenant, false, true, null, true), '/dashboard')
  assert.equal(resolveBrandLandingPath(tenant, false, true, 'own-brand', false), '/own-brand/job')
  assert.equal(resolveBrandLandingPath(generic, false, true, 'own-brand', false), '/')
  assert.equal(resolveBrandLandingPath(generic, false, true, 'own-brand', false, '/job'), '/own-brand/job')
  assert.equal(resolveBrandLandingPath(generic, false, false, 'own-brand', false, '/interviews'), '/own-brand/interviews')
  assert.equal(resolveBrandLandingPath(generic, true, true, 'own-brand', false, '/job'), '/')
  assert.equal(resolveBrandLandingPath(generic, false, true, null, false, '/job'), '/')
  assert.equal(loginDestination({ ...tenant, query: { redirect: '/settings/brand' } }, false, '/own-brand/dashboard'),
    '/settings/brand')
  assert.deepEqual(loginDestination(tenant, true, '/own-brand/dashboard'),
    { path: '/another-brand/activate', query: undefined })
})

function authGuard({ restored = false, activationRequired = false, anonymous = false } = {}) {
  let guard
  let landingCalls = 0
  let userInfoCalls = 0
  const store = {
    accessToken: restored || anonymous ? '' : 'token',
    activationRequired,
    restoreSession: async () => {
      if (anonymous) return false
      store.accessToken = 'token'
      return true
    },
    getUserInfo: async () => { userInfoCalls++ },
    resolveAuthLandingPath: async () => { landingCalls++; return '/remotepeople/dashboard' }
  }
  const router = {
    beforeEach: fn => { guard = fn },
    beforeResolve() {},
    onError() {},
    afterEach() {},
    resolve: path => {
      const pathname = path.split(/[?#]/)[0]
      const match = pathname.match(/^\/[^/]+\/(login|register|activate)$/)
      return { path: pathname, name: match ? `tenant-${match[1]}` : undefined }
    }
  }
  const dependencies = {
    'vue-router': { createRouter: () => router, createWebHistory: () => ({}) },
    '@/store/modules/global': { useGlobalStore: () => store },
    '@/config': { ROUTER_WHITE_LIST: ['/login', '/register'] },
    '@/router/staticRouter': { staticRouter: [], errorRouter: [] },
    '@/config/serviceLoading': { showNavigationLoading() {}, hideNavigationLoading() {} },
    './routerName': { ROUTER_LOGIN: '/login', ROUTER_REGISTER: 'register', ROUTER_ACTIVATE: 'activate' },
    '@/store/modules/menu': { useMenuStore: () => ({ menuList: [] }) },
    '@/utils': { isHasPermission: () => true },
    '@/enums/userPermission': { UserPermissionEnum: {} },
    './authRoutes': authRoutes,
    './brandRoutes': { brandRedirect() {}, withBrandPath: path => path, withOptionalBrand: route => route },
    '@/utils/authTabBranding': { clearAuthTabBranding() {}, restorePendingFavicon() {} },
    'element-plus': { ElMessage: { error() {} } },
    '@/language': { default: { global: { t: key => key } } }
  }
  const source = readFileSync('src/router/index.ts', 'utf8')
    .replace(/import\.meta\.glob\([^)]*\)/, '{}')
    .replace(/import\.meta\.env\.VITE_GLOB_APP_TITLE/g, "'ATS'")
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  const require = id => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
    return dependencies[id]
  }
  new Function('require', 'module', 'exports', 'document', code)(require, module, module.exports, {})
  return {
    async navigate(to) {
      let destination
      await guard(to, { params: {}, meta: {} }, value => { destination = value })
      return destination
    },
    get landingCalls() { return landingCalls },
    get userInfoCalls() { return userInfoCalls }
  }
}

const tenantLogin = query => ({
  path: '/remotepeople/login', name: 'tenant-login', meta: { tenantAuth: true, public: true },
  params: { boardPath: 'remotepeople' }, query
})

for (const restored of [false, true]) {
  test(`authenticated login honors return path with ${restored ? 'restored' : 'existing'} session`, async () => {
    const guard = authGuard({ restored })
    assert.equal(await guard.navigate(tenantLogin({ redirect: '/remotepeople/job?tab=open#list' })),
      '/remotepeople/job?tab=open#list')
    assert.equal(guard.landingCalls, 0)
    assert.equal(guard.userInfoCalls, restored ? 1 : 0)
  })
}

test('authenticated login defaults to dashboard without a usable redirect', async () => {
  for (const query of [{}, { redirect: '' }, { redirect: ['/job'] }, { redirect: '/remotepeople/login' }]) {
    const guard = authGuard()
    assert.equal(await guard.navigate(tenantLogin(query)), '/remotepeople/dashboard')
    assert.equal(guard.landingCalls, 1)
  }
})

test('generic login and activation retain a return path', async () => {
  for (const path of ['/login', '/activate']) {
    const guard = authGuard()
    assert.equal(await guard.navigate({ path, meta: { public: true }, params: {}, query: { redirect: '/job' } }), '/job')
  }
})

test('activation remains ahead of the requested destination', async () => {
  const guard = authGuard({ activationRequired: true })
  assert.deepEqual(await guard.navigate(tenantLogin({ redirect: '/remotepeople/job' })), {
    path: '/remotepeople/activate', query: { redirect: '/remotepeople/job' }
  })
})

test('anonymous visitors can browse jobs but applications remain protected', async () => {
  const source = readFileSync('src/router/modules/jobPosition.ts', 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  const names = new Proxy({}, { get: (_, key) => ({
    ROUTER_JOBS: 'jobs', ROUTER_JOBS_DETAIL: 'jobs/detail',
    ROUTER_APPLICATIONS: 'applications'
  })[key] ?? key })
  const dependencies = {
    '@/hooks/useLocale': { useLocale: () => ({ $t: key => key }) },
    '../routerName': names,
    '@/enums/userPermission': { UserPermissionEnum: {} }
  }
  const require = id => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
    return dependencies[id]
  }
  new Function('require', 'module', 'exports', code)(require, module, module.exports)
  const routes = module.exports.default
  const guard = authGuard({ anonymous: true })
  for (const [name, path] of [['jobs', '/jobs/'], ['jobs/detail', '/jobs/123']]) {
    const meta = routes.find(route => route.name === name).meta
    assert.equal(await guard.navigate({ name, path, meta, params: {}, query: {} }), undefined)
  }
  const meta = routes.find(route => route.name === 'applications').meta
  assert.deepEqual(await guard.navigate({ path: '/applications', fullPath: '/applications', meta, params: {}, query: {} }), {
    path: '/login', query: { redirect: '/applications' }
  })
})
