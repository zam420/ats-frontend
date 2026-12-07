import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse, compileScript } from '@vue/compiler-sfc'
import { computed, defineComponent, reactive, ref } from 'vue'
import ts from 'typescript'
import { authBoardPath, authLocation, loginDestination } from '../src/router/authRoutes.ts'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail })
  return { promise, resolve, reject }
}

function setupPage(name, api) {
  const source = readFileSync(`src/views/${name}/index.vue`, 'utf8')
  const script = compileScript(parse(source).descriptor, { id: name }).content
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const calls = { show: 0, hide: 0, mounted: null, destinations: [] }
  const route = { meta: {}, params: {}, query: {} }
  const message = { error() {}, success() {} }
  const store = {
    email: 'candidate@example.test', activationRequired: false,
    login: async () => {}, onActivated: async () => {}, logOut: async () => {},
    resolveAuthLandingPath: async () => '/'
  }
  const dependencies = {
    vue: { defineComponent },
    'vue-router': { useRoute: () => route, useRouter: () => ({ replace: path => calls.destinations.push(path) }) },
    'vue-i18n': { useI18n: () => ({ t: key => key }) },
    'element-plus': { ElMessage: message },
    axios: { default: { isAxiosError: () => false } },
    '@/api/modules/auth': api,
    '@/config/serviceLoading': {
      showFullScreenLoading: () => calls.show++,
      tryHideFullScreenLoading: () => calls.hide++
    },
    '@/store/modules/global': { useGlobalStore: () => store },
    '@/router/authRoutes': {
      authBoardPath, authLocation, loginDestination
    },
    '@/views/auth-shell/index.vue': {}
  }
  const module = { exports: {} }
  const localStorage = { getItem: () => '', setItem() {}, removeItem() {} }
  const window = { location: { hash: '#token', pathname: '/accept-invitation', search: '' }, history: { state: null, replaceState() {} } }
  const require = id => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
    return dependencies[id]
  }
  new Function('require', 'module', 'exports', 'ref', 'reactive', 'computed', 'onMounted', 'localStorage', 'window', 'ElMessage', 'console',
    code)(require, module, module.exports, ref, reactive, computed, callback => { calls.mounted = callback },
    localStorage, window, message, { error() {} })
  const page = module.exports.default.setup({}, { expose() {} })
  return { page, calls, store, route }
}

for (const name of ['login', 'register', 'activate']) {
  for (const outcome of ['success', 'failure']) {
    test(`${name} shows and clears loading on ${outcome}, without duplicate requests`, async () => {
      const request = deferred()
      let requests = 0
      const invoke = () => { requests++; return request.promise }
      const { page, calls } = setupPage(name, { loginApi: invoke, registerApi: invoke, activateApi: invoke })
      if (name === 'login') Object.assign(page.form, { email: 'candidate@example.test', password: 'password123' })
      if (name === 'register') Object.assign(page.form, { email: 'candidate@example.test', password: 'password123', confirmPassword: 'password123' })
      if (name === 'activate') page.form.activationCode = '12345678'
      const pending = page.submit()
      await page.submit()
      assert.equal(requests, 1)
      assert.equal(calls.show, 1)
      assert.equal(calls.hide, 0)
      if (outcome === 'success') request.resolve({ accessToken: 'token', activationRequired: true })
      else request.reject(new Error('failed'))
      await pending
      assert.equal(calls.hide, 1)
      assert.equal(page.loading.value, false)
    })
  }
}

test('invitation validation and acceptance show loading through each response', async () => {
  const validation = deferred()
  const acceptance = deferred()
  const { page, calls } = setupPage('accept-invitation', {
    validateInvitationApi: () => validation.promise, acceptInvitationApi: () => acceptance.promise
  })
  const checking = calls.mounted()
  assert.equal(calls.show, 1)
  assert.equal(calls.hide, 0)
  validation.resolve('candidate@example.test')
  await checking
  assert.equal(calls.hide, 1)
  page.password.value = 'password123'
  page.confirmation.value = 'password123'
  const accepting = page.submit()
  assert.equal(calls.show, 2)
  assert.equal(calls.hide, 1)
  acceptance.reject(new Error('failed'))
  await accepting
  assert.equal(calls.hide, 2)
  assert.equal(page.submitting.value, false)
})

test('activation logout shows loading until logout completes', async () => {
  const request = deferred()
  const { page, calls, store } = setupPage('activate', {})
  store.logOut = () => request.promise
  const pending = page.logout()
  assert.equal(calls.show, 1)
  assert.equal(calls.hide, 0)
  request.resolve()
  await pending
  assert.equal(calls.hide, 1)
})

test('activation returns to the requested page for generic and branded routes', async () => {
  for (const tenantAuth of [false, true]) {
    const { page, calls, route } = setupPage('activate', { activateApi: async () => {} })
    route.meta.tenantAuth = tenantAuth
    route.params.boardPath = tenantAuth ? 'remotepeople' : undefined
    route.query.redirect = '/remotepeople/job'
    page.form.activationCode = '12345678'
    await page.submit()
    assert.deepEqual(calls.destinations, ['/remotepeople/job'])
  }
})

test('both password reset steps retain the spinner while requests are pending', async () => {
  const codeRequest = deferred()
  const resetRequest = deferred()
  const { page, calls } = setupPage('forgot-password', {
    forgotPasswordApi: () => codeRequest.promise, resetPasswordApi: () => resetRequest.promise
  })
  page.form.email = 'candidate@example.test'
  const sending = page.requestCode()
  assert.equal(calls.show, 1)
  assert.equal(calls.hide, 0)
  codeRequest.resolve()
  await sending
  assert.equal(calls.hide, 1)
  Object.assign(page.form, { resetCode: '12345678', newPassword: 'password123', confirmPassword: 'password123' })
  const resetting = page.reset()
  assert.equal(calls.show, 2)
  assert.equal(calls.hide, 1)
  resetRequest.reject(new Error('failed'))
  await resetting
  assert.equal(calls.hide, 2)
  assert.equal(page.loading.value, false)
})
