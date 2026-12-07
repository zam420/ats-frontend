import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import { compile, computed, createSSRApp, defineComponent, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import ts from 'typescript'

test('active candidates count appears in the widget title', async () => {
  const template = parse(readFileSync('src/views/dashboard/index.vue', 'utf8')).descriptor.template.content
  const fragment = template.match(/<section class="widget active-candidates">[\s\S]*?<\/section>/)[0]
  for (const count of [0, 9]) {
    const app = createSSRApp({
      setup: () => ({ data: { active_applications: count, stages: [{ name: 'Applied', count }] }, progress: () => count ? 100 : 0 }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    app.component('ElProgress', defineComponent({ setup: () => () => null }))
    const html = await renderToString(app)
    assert.match(html, new RegExp(`<h2>dashboard.activeCandidates \\(${count}\\)</h2>`))
    assert.doesNotMatch(html, /dashboard.activeApplications|active-total/)
    assert.match(html, /Applied/)
  }
})

test('concluded statistics remain visible while an empty chart is hidden', async () => {
  const descriptor = parse(readFileSync('src/views/dashboard/index.vue', 'utf8')).descriptor
  const script = compileScript(descriptor, { id: 'dashboard' }).content
  const code = ts.transpileModule(script, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const dependencies = {
    vue: { defineComponent },
    '@/api/modules/dashboard': {},
    '@/enums/userPermission': { UserPermissionEnum: { DASHHRA: 'dashhra' } },
    '@/hooks/useLocale': { useLocale: () => ({ $t: key => key, currentLocale: ref('en') }) },
    '@/store/modules/global': { useGlobalStore: () => ({ permissions: ['dashhra'], userInfo: {} }) }
  }
  const require = id => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
    return dependencies[id]
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', 'ref', 'computed', 'watch', 'onBeforeUnmount', code)(
    require, module, module.exports, ref, computed, () => {}, () => {}
  )
  const bindings = module.exports.default.setup({}, { expose() {} })
  const fragment = descriptor.template.content.match(/<section class="widget concluded-candidates">[\s\S]*?<\/section>/)[0]
  const render = compile(fragment)
  for (let index = -1; index < 4; index++) {
    const counts = [0, 0, 0, 0]
    if (index >= 0) counts[index] = 1
    bindings.data.value = {
      rejected: counts[0], offer_cancelled: counts[1], not_joined: counts[2], onboarded: counts[3]
    }
    const app = createSSRApp({
      setup: () => ({ concluded: bindings.concluded, concludedChart: bindings.concludedChart }),
      render
    })
    app.config.globalProperties.$t = key => key
    const html = await renderToString(app)
    assert.match(html, /class="widget concluded-candidates"/)
    assert.equal((html.match(/class="concluded-row"/g) ?? []).length, 4)
    if (index < 0) assert.doesNotMatch(html, /class="concluded-chart"/)
    else assert.match(html, /class="concluded-chart"[^>]*conic-gradient/)
  }
})
