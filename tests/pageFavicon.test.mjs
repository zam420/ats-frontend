import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as vue from 'vue'
import { createRenderer, h, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

const source = readFileSync(new URL('../src/utils/pageFavicon.ts', import.meta.url), 'utf8')
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const module = { exports: {} }
const attributes = {}
const icon = {
  setAttribute: (name, value) => { attributes[name] = value },
  removeAttribute: name => { delete attributes[name] }
}
const document = { title: '', querySelector: () => icon }
const restoreDefaultFavicon = () => { attributes.href = '/rp-mark.svg'; attributes.type = 'image/svg+xml' }
new Function('require', 'module', 'exports', 'document', code)(
  () => ({ restoreDefaultFavicon }), module, module.exports, document
)
const { createPageFaviconManager } = module.exports

test('brand favicon is used on non-auth pages and refreshed after branding changes', async () => {
  let url = '/first.png'
  const paths = []
  const manager = createPageFaviconManager(async path => {
    paths.push(path)
    return { success: true, result: { favicon_url: url } }
  }, value => `https://example.test${value}`)

  await manager.update('riot', false)
  assert.equal(attributes.href, 'https://example.test/first.png')
  assert.equal(attributes.type, undefined)
  url = '/updated.png'
  await manager.refresh()
  assert.equal(attributes.href, 'https://example.test/updated.png')
  assert.deepEqual(paths, ['riot', 'riot'])
  await manager.update('', false)
  assert.equal(attributes.href, '/rp-mark.svg')
})

test('login retains the same brand favicon while the landing page branding loads', async () => {
  let resolveBranding
  const manager = createPageFaviconManager(
    () => new Promise(resolve => { resolveBranding = resolve }),
    value => value
  )
  await manager.update('riot', true)
  attributes.href = '/brand.png'
  const landing = manager.update('riot', false)
  assert.equal(attributes.href, '/brand.png')
  resolveBranding({ success: true, result: { favicon_url: '/brand.png' } })
  await landing
  assert.equal(attributes.href, '/brand.png')

  const refresh = manager.refresh()
  assert.equal(attributes.href, '/brand.png')
  resolveBranding({ success: true, result: { favicon_url: null } })
  await refresh
  assert.equal(attributes.href, '/rp-mark.svg')

  attributes.href = '/brand.png'
  const otherBrand = manager.update('other', false)
  assert.equal(attributes.href, '/rp-mark.svg')
  resolveBranding({ success: true, result: { favicon_url: '/other.png' } })
  await otherBrand
  assert.equal(attributes.href, '/other.png')
})

test('stale requests cannot overwrite a newer brand or auth page favicon', async () => {
  let resolveFirst
  const manager = createPageFaviconManager(path => path === 'old'
    ? new Promise(resolve => { resolveFirst = resolve })
    : Promise.resolve({ success: true, result: { favicon_url: '/new.png' } }), value => value)
  const first = manager.update('old', false)
  await manager.update('new', false)
  resolveFirst({ success: true, result: { favicon_url: '/old.png' } })
  await first
  assert.equal(attributes.href, '/new.png')

  const pending = manager.update('old', false)
  await manager.update('new', true)
  attributes.href = '/auth.png'
  resolveFirst({ success: true, result: { favicon_url: '/old.png' } })
  await pending
  assert.equal(attributes.href, '/auth.png')
})

test('missing favicon and failed lookup restore the default', async () => {
  const manager = createPageFaviconManager(async path => {
    if (path === 'bad') throw new Error('unavailable')
    return { success: true, result: { favicon_url: null } }
  }, value => value)
  await manager.update('empty', false)
  assert.equal(attributes.href, '/rp-mark.svg')
  const original = console.error
  const errors = []
  console.error = (...args) => errors.push(args)
  try {
    await manager.update('bad', false)
    assert.equal(attributes.href, '/rp-mark.svg')
    assert.equal(errors.length, 1)
  } finally {
    console.error = original
  }
})

test('delayed auth shell cleanup does not overwrite the destination page favicon', async () => {
  const renderer = createRenderer({
    createElement: type => ({ type, children: [] }),
    insert: (node, parent) => { node.parent = parent; parent.children.push(node) },
    remove: node => { if (node.parent) node.parent.children = node.parent.children.filter(child => child !== node) },
    createText: text => ({ text }),
    createComment: text => ({ text }),
    setText: (node, text) => { node.text = text },
    setElementText: (node, text) => { node.text = text },
    parentNode: node => node.parent ?? null,
    nextSibling: () => null,
    patchProp: () => {}
  })
  const route = reactive({ meta: { tenantAuth: true }, params: { boardPath: 'riot' } })
  const showAuth = ref(true)
  const branding = async () => ({
    success: true,
    result: { name: 'Riot', favicon_url: '/brand.png', menubar_logo_url: null, login_sidebar_url: null }
  })
  const manager = createPageFaviconManager(
    branding,
    value => value
  )
  const shellSource = readFileSync(new URL('../src/views/auth-shell/index.vue', import.meta.url), 'utf8')
  const script = compileScript(parse(shellSource).descriptor, { id: 'auth-shell' }).content
  const shellCode = ts.transpileModule(script.replaceAll('import.meta.env.VITE_GLOB_APP_TITLE', "'App'"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  }).outputText
  const shellModule = { exports: {} }
  const modules = {
    vue,
    'vue-router': { useRoute: () => route },
    '@/api/modules/jobs': { resolveJobLogoUrl: value => value },
    '@/api/modules/tenant': { getPublicBranding: branding },
    '@/utils/authTabBranding': { clearAuthTabBranding: () => { attributes.href = 'pending' }, restoreDefaultFavicon }
  }
  new Function('require', 'module', 'exports', 'document', 'ref', 'watch', 'onBeforeUnmount', shellCode)(
    name => modules[name] ?? {}, shellModule, shellModule.exports, document, ref, watch, onBeforeUnmount
  )
  const Auth = { ...shellModule.exports.default, render: () => h('div') }
  const App = {
    setup: () => () => showAuth.value ? h(Auth, { title: 'Login' }) : h('main')
  }
  const app = renderer.createApp(App)
  app.mount({ children: [] })
  await Promise.resolve()
  route.meta.tenantAuth = false
  await nextTick()
  await manager.update('riot', false)
  showAuth.value = false
  await nextTick()
  assert.equal(attributes.href, '/brand.png')
  app.unmount()
})
