import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { join, resolve } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'

test('public job category filter renders in order and search state copies and resets', async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), 'ats-job-category-'))
  let server
  try {
    server = await createServer({
      configFile: false, logLevel: 'error', cacheDir,
      optimizeDeps: { noDiscovery: true },
      plugins: [{
        name: 'job-filter-test-dependencies',
        enforce: 'pre',
        resolveId(id) {
          const normalized = id.replaceAll('\\', '/')
          if (normalized.endsWith('/src/api/modules/jobs')) return '\0test-jobs'
          if (normalized.endsWith('/src/enums/workLocationEnum')) return '\0test-locations'
        },
        load(id) {
          if (id === '\0test-jobs') return 'export const getJobsFilters = () => {}'
          if (id === '\0test-locations') return 'export const WorkLocation = {}'
        }
      }, vue()],
      resolve: { alias: { '@': resolve('src') } },
      server: { middlewareMode: true, hmr: false }
    })
    const { emptyJobSearch, copyJobSearch } = await server.ssrLoadModule('/src/views/jobs/jobSearch.ts')
    const form = emptyJobSearch()
    form.jobFunctions.push(12)
    const selected = copyJobSearch(form)
    form.jobFunctions.push(28)
    assert.deepEqual(selected.jobFunctions, [12])
    assert.deepEqual(emptyJobSearch().jobFunctions, [])

    const { default: Filters } = await server.ssrLoadModule('/src/views/jobPosition/components/JobSearchFilters.vue')
    const render = async showJobCategory => {
      const app = createSSRApp({ render: () => h(Filters, {
        modelValue: selected, showStatus: false, showJobCategory,
        fields: { job_functions: [{ id: 12, name: 'Engineering' }] }
      }) })
      app.config.globalProperties.$t = key => key
      app.component('ElForm', { setup: (_, { slots }) => () => h('form', slots.default?.()) })
      app.component('ElFormItem', { props: ['label'], setup: (props, { slots }) => () => h('div', [props.label, slots.default?.()]) })
      app.component('ElSelect', { setup: (_, { slots }) => () => h('div', slots.default?.()) })
      app.component('ElOption', { props: ['label'], setup: props => () => h('span', props.label) })
      app.component('ElButton', { setup: (_, { slots }) => () => h('button', slots.default?.()) })
      app.component('ElInput', { setup: () => () => h('input') })
      return renderToString(app)
    }
    const html = await render(true)
    assert.ok(html.indexOf('jobPosition.experienceLevel') < html.indexOf('jobPosition.jobCategory'))
    assert.ok(html.indexOf('jobPosition.jobCategory') < html.indexOf('jobPosition.datePosted'))
    assert.match(html, /Engineering/)
    assert.doesNotMatch(await render(false), /jobPosition\.jobCategory/)
  } finally {
    if (server) await server.close()
    rmSync(cacheDir, { recursive: true, force: true })
  }
})
