import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { join, resolve } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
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
          if (normalized.endsWith('/api/modules/jobs')) return '\0test-jobs'
          if (normalized.endsWith('/enums/workLocationEnum')) return '\0test-locations'
          if (normalized.endsWith('/src/config') || normalized === '@/config') return '\0test-config'
        },
        load(id) {
          if (id === '\0test-jobs') return 'export const getJobsFilters = () => {}; export const resolveJobLogoUrl = url => url'
          if (id === '\0test-locations') return 'export const WorkLocation = { 0: { name: "Remote" } }'
          if (id === '\0test-config') return 'export const DATE_FORMAT = "YYYY-MM-DD"'
        }
      }, vue(), AutoImport({ imports: ['vue'], dts: false })],
      resolve: { alias: { '@': resolve('src') } },
      server: { middlewareMode: true, hmr: false }
    })
    const { emptyJobSearch, copyJobSearch } = await server.ssrLoadModule('/src/views/jobs/jobSearch.ts')
    const form = emptyJobSearch()
    form.jobFunctions.push(12)
    form.expatSponsorshipTypes.push(0, 2)
    const selected = copyJobSearch(form)
    form.jobFunctions.push(28)
    form.expatSponsorshipTypes.push(1)
    assert.deepEqual(selected.jobFunctions, [12])
    assert.deepEqual(selected.expatSponsorshipTypes, [0, 2])
    assert.deepEqual(emptyJobSearch().jobFunctions, [])
    assert.deepEqual(emptyJobSearch().expatSponsorshipTypes, [])

    const { default: Filters } = await server.ssrLoadModule('/src/views/jobPosition/components/JobSearchFilters.vue')
    const render = async (showJobCategory, showExpatSponsorship = true) => {
      const app = createSSRApp({ render: () => h(Filters, {
        modelValue: selected, showStatus: false, showJobCategory, showExpatSponsorship,
        fields: { job_functions: [{ id: 12, name: 'Engineering' }],
          expat_sponsorship_types: [{ id: 0, name: 'Not Supported' }, { id: 2, name: 'Supported (Local residents only)' }] }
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
    assert.match(html, /jobPosition\.expatSponsorship/)
    assert.match(html, /Supported \(Local residents only\)/)
    assert.doesNotMatch(await render(false), /jobPosition\.jobCategory/)
    assert.doesNotMatch(await render(false, false), /jobPosition\.expatSponsorship/)
    const header = readFileSync(resolve('src/views/jobs/JobHeaderSearch.vue'), 'utf8')
    assert.match(header, /\.jobs-filters-popover \.job-search \{ grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/)
    assert.match(header, /:show-expat-sponsorship="!dateApplied"/)

    const { default: JobCard } = await server.ssrLoadModule('/src/views/jobs/JobCard.vue')
    const card = createSSRApp({ render: () => h(JobCard, {
      job: { id: 'job', title: 'Engineer', company_name: 'Company', employment_type: 1,
        work_arrangement_type: 2, job_function: 12, work_location: [0] },
      fields: { employment_types: [{ id: 1, name: 'Full time' }], work_arrangement_types: [{ id: 2, name: 'Hybrid' }],
        job_functions: [{ id: 12, name: 'Ingénierie' }] }
    }) })
    card.config.globalProperties.$t = key => key
    card.component('el-tooltip', { setup: (_, { slots }) => () => h('span', slots.default?.()) })
    const cardHtml = await renderToString(card)
    assert.ok(cardHtml.indexOf('jobPosition.workArrangement') < cardHtml.indexOf('jobPosition.jobFunction'))
    assert.ok(cardHtml.indexOf('jobPosition.jobFunction') < cardHtml.indexOf('jobPosition.workLocation'))
    assert.match(cardHtml, /Ingénierie/)

    const { readJobPreview } = await server.ssrLoadModule('/src/views/jobPosition/jobPreview.ts')
    const previousStorage = globalThis.sessionStorage
    try {
      globalThis.sessionStorage = { getItem: () => JSON.stringify({ title: 'Engineer', description: '', jobFunction: 'Ingénierie' }) }
      assert.equal(readJobPreview(`job-preview:${'1'.repeat(32)}`).jobFunction, 'Ingénierie')
      globalThis.sessionStorage = { getItem: () => JSON.stringify({ title: 'Engineer', description: '' }) }
      assert.equal(readJobPreview(`job-preview:${'1'.repeat(32)}`).jobFunction, '')
    } finally {
      globalThis.sessionStorage = previousStorage
    }
  } finally {
    if (server) await server.close()
    rmSync(cacheDir, { recursive: true, force: true })
  }
})
