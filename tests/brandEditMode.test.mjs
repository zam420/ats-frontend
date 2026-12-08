import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'
import { transform } from 'esbuild'
import { createRenderer, h, nextTick, reactive, ssrContextKey } from 'vue'
import { routeLocationKey, routerKey } from 'vue-router'

test('brand edit mode restores cancelled drafts and profile sections appear only on edit pages', async () => {
  const tenant = {
    id: 'brand', name: 'Original', description: 'Description', job_board_path: 'brand',
    job_board_enabled: false, customize_sidebar: false, subscription_tier: 'PLUS',
    email_header_banner_enabled: false, email_footer_banner_enabled: false,
    has_logo: false, has_header_logo: false, has_banner: false, has_favicon: false,
    has_menubar_logo: false, has_login_sidebar: false, has_email_header_banner: false,
    has_email_footer_banner: false,
    smtp_accounts: [{ id: 'smtp', host: 'mail.test', port: 587, username: 'mail@test.example', security: 'STARTTLS', has_password: true }]
  }
  globalThis.__brandTest = { tenant, saves: 0 }
  globalThis.window = { location: { host: 'localhost' } }
  globalThis.ElMessage = { success() {}, error() {} }
  const mocks = {
    '/api/modules/tenant': `
      export const getCurrentBrand = async () => ({ success: true, result: globalThis.__brandTest.tenant })
      export const getTenant = getCurrentBrand
      export const getTenantFilters = async () => ({ success: true, result: {
        subscription_tiers: [{ code: 'PLUS', name: 'Plus' }], smtp_security_types: [{ code: 'STARTTLS', name: 'STARTTLS' }]
      } })
      export const saveTenant = async () => { globalThis.__brandTest.saves++; return { success: true } }
      export const getTenantImage = () => {}; export const getCurrentBrandImage = () => {}; export const testTenantSmtp = () => {}
    `,
    '/api/modules/jobs': 'export const getPublicBoardFilters = () => {}; export const getPublicBoardJobs = () => {}',
    '/hooks/useLocale': 'export const useLocale = () => ({ $t: key => key })',
    '/hooks/usePersistentTab': "import { ref } from 'vue'; export const usePersistentTab = () => ref('profile')",
    '/store/modules/global': 'export const useGlobalStore = () => ({ email: "user@test.example" })',
    '/utils/mittBus': 'export default { emit() {} }',
    '/layout/CandidateLayout.vue': 'export default { render() { return null } }',
    '/views/jobs/JobHeaderSearch.vue': 'export default { render() { return null } }',
    '/views/jobs/JobCard.vue': 'export default { render() { return null } }',
    '/views/jobs/jobSearch': 'export const emptyJobSearch = () => ({})',
    '/views/settings/tenantManagement/TenantImageField.vue': `
      import { h } from 'vue'
      export default { props: ['kind', 'disabled'], setup: props => () => h('image-field', { kind: props.kind, disabled: props.disabled }) }
    `
  }
  const server = await createServer({
    configFile: false, logLevel: 'error',
    plugins: [{
      name: 'brand-edit-test-mocks',
      enforce: 'pre',
      resolveId(id, importer) {
        const path = id.startsWith('@/') ? `/src/${id.slice(2)}` : id.startsWith('./') && importer
          ? `${importer.replaceAll('\\', '/').replace(/\/[^/]*$/, '')}/${id.slice(2)}` : id
        const key = Object.keys(mocks).find(suffix => path.endsWith(suffix))
        if (key) return `\0mock:${key}`
      },
      load(id) { if (id.startsWith('\0mock:')) return mocks[id.slice(6)] }
    }, vue(), AutoImport({ imports: ['vue', 'vue-router'], dts: false })],
    resolve: { alias: { '@': resolve('src') } },
    server: { middlewareMode: true, hmr: false }
  })
  const renderer = createRenderer({
    createElement: type => ({ type, props: {}, children: [] }),
    createText: text => ({ type: '#text', text }),
    createComment: text => ({ type: '#comment', text }),
    setText: (node, text) => { node.text = text },
    setElementText: (node, text) => { node.children = [{ type: '#text', text }] },
    parentNode: node => node.parent,
    nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
    insert(node, parent, anchor) {
      if (node.parent) {
        const old = node.parent.children.indexOf(node)
        if (old >= 0) node.parent.children.splice(old, 1)
      }
      node.parent = parent
      const index = anchor ? parent.children.indexOf(anchor) : -1
      parent.children.splice(index < 0 ? parent.children.length : index, 0, node)
    },
    remove(node) {
      const index = node.parent?.children.indexOf(node) ?? -1
      if (index >= 0) node.parent.children.splice(index, 1)
    },
    patchProp: (node, key, _old, value) => { node.props[key] = value }
  })
  let app
  try {
    const { default: Form } = await server.ssrLoadModule('/src/views/settings/tenantManagement/TenantForm.vue')
    const filename = resolve('src/views/settings/tenantManagement/TenantForm.vue')
    const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
    const script = compileScript(descriptor, { id: 'brand-test' })
    const template = compileTemplate({ source: descriptor.template.content, filename, id: 'brand-test',
      compilerOptions: { bindingMetadata: script.bindings } })
    assert.deepEqual(template.errors, [])
    const compiled = await transform(template.code, { format: 'cjs' })
    const module = { exports: {} }
    new Function('require', 'module', 'exports', compiled.code)(createRequire(import.meta.url), module, module.exports)
    Form.render = module.exports.render
    const stub = type => ({ inheritAttrs: false, props: ['disabled', 'modelValue', 'label', 'name'],
      setup: (props, { attrs, slots, expose }) => {
        if (type === 'form') expose({ validate: async () => {
          if (globalThis.__brandTest.validation) await globalThis.__brandTest.validation
          return true
        }, clearValidate() {} })
        return () => type === 'dialog' && !props.modelValue ? null
          : h(type, { ...attrs, disabled: props.disabled, label: props.label, name: props.name }, [
            slots.right?.(), slots.default?.(), slots.footer?.(), slots.reference?.()
          ])
      } })
    let root
    const mount = async (name, id = '') => {
      app = renderer.createApp(Form)
      app.config.globalProperties.$t = key => key
      app.directive('loading', {})
      app.provide(ssrContextKey, { modules: new Set() })
      app.provide(routeLocationKey, reactive({ name, params: { id }, path: '/settings/brand', fullPath: '/settings/brand' }))
      app.provide(routerKey, { push() {} })
      for (const [component, type] of Object.entries({
        EspMain: 'main', ElTabs: 'tabs', ElTabPane: 'tab', ElForm: 'form', ElFormItem: 'form-item',
        ElInput: 'input', ElSelect: 'select', ElOption: 'option', ElCheckbox: 'checkbox',
        ElButton: 'button', ElDialog: 'dialog', ElInputNumber: 'input', ElAlert: 'alert', ElEmpty: 'empty'
      })) app.component(component, stub(type))
      root = { type: 'root', children: [] }
      app.mount(root)
      await new Promise(resolve => setTimeout(resolve, 20))
      await nextTick()
    }
    await mount('ROUTER_SETTINGS_BRAND')
    const state = app._instance.setupState
    const nodes = () => {
      const all = []
      const walk = node => { all.push(node); for (const child of node.children ?? []) walk(child) }
      walk(root)
      return all
    }
    const text = node => node.text ?? (node.children ?? []).map(text).join('')
    const button = label => nodes().find(node => node.type === 'button' && text(node) === label)
    assert.equal(state.controlsDisabled, true)
    assert.ok(button('opt.edit'))
    assert.equal(button('button.save'), undefined)
    assert.ok(nodes().filter(node => node.type === 'image-field').every(node => node.props.disabled))
    assert.ok(nodes().filter(node => node.type === 'form' || node.type === 'checkbox').every(node => node.props.disabled))
    await state.save()
    assert.equal(globalThis.__brandTest.saves, 0)

    button('opt.edit').props.onClick()
    await nextTick()
    assert.equal(state.controlsDisabled, false)
    assert.ok(button('button.cancel'))
    assert.equal(nodes().find(node => node.type === 'image-field' && node.props.kind === 'logo').props.disabled, false)
    assert.equal(button('tenantManagement.smtpRemove').props.disabled, false)
    state.form.name = 'Changed'
    state.boardEnabled = true
    state.emailBannerEnabled.emailHeaderBanner = true
    state.smtpAccounts.splice(0, 1)
    state.images.logo.removed = true
    state.images.logo.file = new File(['draft'], 'logo.png')
    state.images.logo.newUrl = URL.createObjectURL(new Blob(['draft']))
    state.images.logo.validating = true
    const imageVersion = state.images.logo.version
    button('button.cancel').props.onClick()
    await nextTick()
    assert.equal(state.form.name, 'Original')
    assert.equal(state.boardEnabled, false)
    assert.equal(state.emailBannerEnabled.emailHeaderBanner, false)
    assert.equal(state.smtpAccounts[0].username, 'mail@test.example')
    assert.equal(state.images.logo.removed, false)
    assert.equal(state.images.logo.file, null)
    assert.equal(state.images.logo.newUrl, '')
    assert.equal(state.images.logo.validating, false)
    assert.equal(state.images.logo.version, imageVersion + 1)
    assert.equal(state.controlsDisabled, true)
    assert.equal(button('button.cancel'), undefined)

    button('opt.edit').props.onClick()
    await nextTick()
    let finishValidation
    globalThis.__brandTest.validation = new Promise(resolve => { finishValidation = resolve })
    const pendingSave = state.save()
    button('button.cancel').props.onClick()
    await nextTick()
    button('opt.edit').props.onClick()
    finishValidation()
    await pendingSave
    globalThis.__brandTest.validation = undefined
    assert.equal(globalThis.__brandTest.saves, 0)
    await state.save()
    await nextTick()
    assert.equal(globalThis.__brandTest.saves, 1)
    assert.equal(state.controlsDisabled, true)
    assert.ok(button('opt.edit'))

    app.unmount()
    await mount('ROUTER_SETTINGS_TENANT_EDIT', 'brand')
    const profileSection = () => {
      const item = nodes().find(node => node.type === 'form-item' && node.props.label === 'tenantManagement.organizationName')
      return item.parent.parent
    }
    assert.equal(profileSection().props.class, 'board-section')
    assert.equal(app._instance.setupState.controlsDisabled, false)
    app.unmount()
    await mount('ROUTER_SETTINGS_TENANT_CREATE')
    assert.notEqual(profileSection().props.class, 'board-section')
  } finally {
    app?.unmount()
    await server.close()
    delete globalThis.__brandTest
    delete globalThis.window
    delete globalThis.ElMessage
  }
})
