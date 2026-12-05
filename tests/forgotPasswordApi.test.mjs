import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { resolve } from 'node:path'
import axios from 'axios'
import { createServer } from 'vite'

test('forgot-password and registration send the brand in the API URL', async () => {
  const previousAdapter = axios.defaults.adapter
  const previousStorage = globalThis.localStorage
  const requests = []
  axios.defaults.adapter = async config => {
    requests.push({ url: config.url, body: JSON.parse(config.data) })
    return { data: { access_token: 'token' }, status: 200, statusText: 'OK', headers: {}, config }
  }
  globalThis.localStorage = { getItem: () => null }
  let server
  try {
    server = await createServer({
      configFile: false,
      resolve: { alias: { '@': resolve('src') } },
      server: { middlewareMode: true },
      appType: 'custom'
    })
    const { forgotPasswordApi, registerApi } = await server.ssrLoadModule('/src/api/modules/auth.ts')
    await forgotPasswordApi('candidate@example.test', 'acme')
    await forgotPasswordApi('candidate@example.test')
    await forgotPasswordApi('candidate@example.test', 'a b')
    const registration = { userName: 'candidate@example.test', email: 'candidate@example.test', password: 'password123' }
    await registerApi(registration, 'acme')
    await registerApi(registration)
    await registerApi(registration, 'a b')
    assert.deepEqual(requests, [
      { url: '/api/auth/forgotPassword/acme', body: { email: 'candidate@example.test' } },
      { url: '/api/auth/forgotPassword', body: { email: 'candidate@example.test' } },
      { url: '/api/auth/forgotPassword/a%20b', body: { email: 'candidate@example.test' } },
      { url: '/api/auth/register/acme', body: { user_name: 'candidate@example.test', email: 'candidate@example.test', password: 'password123' } },
      { url: '/api/auth/register', body: { user_name: 'candidate@example.test', email: 'candidate@example.test', password: 'password123' } },
      { url: '/api/auth/register/a%20b', body: { user_name: 'candidate@example.test', email: 'candidate@example.test', password: 'password123' } }
    ])
  } finally {
    await server?.close()
    axios.defaults.adapter = previousAdapter
    globalThis.localStorage = previousStorage
  }
})
