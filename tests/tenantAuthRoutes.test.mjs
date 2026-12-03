import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { authLocation, authPath } from '../src/router/authRoutes.ts'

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
