import { strict as assert } from 'node:assert'
import { test } from 'node:test'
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
