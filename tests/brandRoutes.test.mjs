import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { brandHref, brandRedirect, unbrandPath, withOptionalBrand } from '../src/router/brandRoutes.ts'

const component = {}
const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/:boardPath/jobs', name: 'public-job-board', component, meta: { public: true } },
    { path: '/:boardPath?/account', component, meta: { authOnly: true },
      children: [{ path: 'profile', name: 'profile', component }] },
    { path: '/layout', component, children: [
      withOptionalBrand({ path: '/applications', name: 'applications', component, meta: { permissionCode: 'jpsc' } }),
      withOptionalBrand({ path: '/job', name: 'job', component, meta: { permissionCode: 'jpm' } }),
      withOptionalBrand({ path: '/settings', component, children: [
        { path: '/settings/brand', name: 'brand', component, meta: { permissionCode: 'clncure' } },
        { path: 'detail/:id', name: 'detail', component }
      ] })
    ] },
    { path: '/:pathMatch(.*)*', name: 'not-found', component }
  ]
})

test('branded and unbranded application routes retain their names and authorization metadata', () => {
  for (const [path, name, permission] of [
    ['/applications', 'applications', 'jpsc'], ['/riot/applications', 'applications', 'jpsc'],
    ['/job', 'job', 'jpm'], ['/riot/job', 'job', 'jpm'],
    ['/settings/brand', 'brand', 'clncure'], ['/riot/settings/brand', 'brand', 'clncure']
  ]) {
    const route = router.resolve(path)
    assert.equal(route.name, name)
    assert.equal(route.meta.permissionCode, permission)
  }
  assert.equal(router.resolve('/riot/settings/detail/123').name, 'detail')
  assert.equal(router.resolve('/riot/account/profile').meta.authOnly, true)
  assert.equal(router.resolve('/riot/jobs').name, 'public-job-board')
})

test('navigation keeps the current brand, query and fragment without overriding explicit brands', () => {
  const from = router.resolve('/riot/jobs')
  const target = router.resolve('/applications?tab=open#details')
  assert.deepEqual(brandRedirect(router, target, from), {
    path: '/riot/applications', query: { tab: 'open' }, hash: '#details'
  })
  assert.equal(brandRedirect(router, router.resolve('/other/jobs'), from), undefined)
  assert.equal(brandRedirect(router, router.resolve('/missing'), from), undefined)
  assert.equal(brandRedirect(router, target, router.resolve('/applications')), undefined)
  assert.equal(unbrandPath('/riot/settings/brand', 'riot'), '/settings/brand')
})

test('new-tab links preserve the brand and existing brand destinations', async () => {
  await router.push('/riot/job')
  assert.equal(brandHref(router, { path: '/settings/brand', query: { mode: 'edit' }, hash: '#logo' }),
    '/riot/settings/brand?mode=edit#logo')
  assert.equal(brandHref(router, '/other/jobs'), '/other/jobs')
  assert.equal(brandHref(router, '/missing'), '/missing')
  await router.push('/job')
  assert.equal(brandHref(router, '/settings/brand'), '/settings/brand')
})

test('router navigation stays branded across named and path-based links', async () => {
  const navigation = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:boardPath/jobs', name: 'board', component },
      withOptionalBrand({ path: '/applications', name: 'applications', component }),
      withOptionalBrand({ path: '/applications/:id', name: 'detail', component })
    ]
  })
  navigation.beforeEach((to, from) => brandRedirect(navigation, to, from) ?? true)
  await navigation.push('/riot/jobs')
  await navigation.push({ name: 'applications', query: { tab: 'open' }, hash: '#list' })
  assert.equal(navigation.currentRoute.value.fullPath, '/riot/applications?tab=open#list')
  await navigation.push({ name: 'detail', params: { id: '123' } })
  assert.equal(navigation.currentRoute.value.fullPath, '/riot/applications/123')
  await navigation.push('/other/jobs')
  assert.equal(navigation.currentRoute.value.fullPath, '/other/jobs')
})
