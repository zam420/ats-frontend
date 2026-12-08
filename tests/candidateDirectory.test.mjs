import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { compile, createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { candidateMatchesTab, filterCandidates } from '../src/views/candidates/directory.ts'
import { withOptionalBrand } from '../src/router/brandRoutes.ts'
import * as routerNames from '../src/router/routerName.ts'

const row = (id, closed, stage, future = false) => ({
  id, job_id: 'job-42', name: id, email: `${id}@example.test`, phone: '+44 123', current_location: 'London',
  resume_name: 'cv.pdf', job_title: 'Engineer', job_status: 1, job_status_label: 'Open',
  job_department: 'Engineering', created_at: '2026-01-03T10:00:00',
  closed, stage_name: 'Applied', stage_type: stage, closed_at_stage_name: 'Screening',
  closed_at_stage_type: 'SCREENING', consider_for_other_openings: future,
  applied_on: '2026-01-03', application_stage: 'Applied', rejected_stage: 'Screening',
  potential_future_hire: future ? 'Yes' : 'No'
})

test('candidates menu requires jpc rather than jps', () => {
  const enumSource = readFileSync(new URL('../src/enums/userPermission.ts', import.meta.url), 'utf8')
  const enumCode = ts.transpileModule(enumSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const enumModule = { exports: {} }
  new Function('module', 'exports', enumCode)(enumModule, enumModule.exports)
  const routeSource = readFileSync(new URL('../src/router/modules/jobPosition.ts', import.meta.url), 'utf8')
  const compiledRoute = ts.transpileModule(routeSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const dependencies = {
    '@/hooks/useLocale': { useLocale: () => ({ $t: key => key }) },
    '../routerName': routerNames,
    '@/enums/userPermission': enumModule.exports
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiledRoute)(id => {
    if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
    return dependencies[id]
  }, module, module.exports)

  const utilsSource = readFileSync(new URL('../src/utils/index.ts', import.meta.url), 'utf8')
  const utils = ts.createSourceFile('utils.ts', utilsSource, ts.ScriptTarget.Latest, true)
  const menuFilter = utils.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'getShowMenuList')
  assert.ok(menuFilter)
  const code = ts.transpileModule(menuFilter.getText(utils).replace(/^export /, ''), {}).outputText
  const getShowMenuList = new Function(`${code}; return getShowMenuList`)()
  const visible = permissions => getShowMenuList(module.exports.default, permissions).map(item => item.name)
  assert.ok(visible(['jpc']).includes(routerNames.ROUTER_CANDIDATES))
  assert.ok(!visible(['jps']).includes(routerNames.ROUTER_CANDIDATES))
  assert.ok(visible(['jpc', 'jps']).includes(routerNames.ROUTER_CANDIDATES))
})

test('candidate name links use the job and application ids on every tab', async () => {
  const template = parse(readFileSync(new URL('../src/views/candidates/index.vue', import.meta.url), 'utf8')).descriptor.template.content
  const slot = template.match(/<template #name="\{ row \}">([\s\S]*?)<\/template>/)
  assert.ok(slot)
  const candidates = [
    ['inProgress', row('open', false, 'APPLIED')],
    ['onboarded', row('onboarded', false, 'ONBOARDED')],
    ['closed', row('closed', true, null)],
    ['future', row('future', true, null, true)]
  ]
  const router = createRouter({ history: createMemoryHistory(), routes: [
    withOptionalBrand({ path: '/candidates', name: 'candidates', component: {} }),
    withOptionalBrand({ path: '/job/:jobId/candidate/:candidateId', name: 'candidate-detail', component: {} })
  ] })
  const render = compile(`<div>${slot[1]}</div>`)
  await router.push('/remotepeople/candidates')
  for (const [tab, candidate] of candidates) {
    assert.equal(candidateMatchesTab(candidate, tab), true)
    let target
    const app = createSSRApp({
      setup: () => ({
        row: candidate,
        route: router.currentRoute.value, activeTab: tab, ROUTER_CANDIDATE_DETAIL: 'candidate-detail'
      }),
      render
    })
    app.component('RouterLink', defineComponent({
      props: ['to'],
      setup(props, { slots }) {
        target = props.to
        return () => h('a', { href: router.resolve(props.to).href }, slots.default?.())
      }
    }))
    const html = await renderToString(app)
    assert.match(html, new RegExp(`href="/remotepeople/job/job-42/candidate/${candidate.id}\\?from=candidates"`))
    assert.match(html, new RegExp(`>${candidate.name}</a>`))
    assert.deepEqual(target.state.returnToTab, { path: '/remotepeople/candidates', tab })
  }
  const placeholder = createSSRApp({
    setup: () => ({ row: {}, route: router.currentRoute.value, activeTab: 'inProgress', ROUTER_CANDIDATE_DETAIL: 'candidate-detail' }),
    render
  })
  placeholder.component('RouterLink', defineComponent({
    setup() { throw new Error('A placeholder row must not create a link') }
  }))
  assert.equal(await renderToString(placeholder), '<div><!--v-if--></div>')
})

test('tabs distinguish open, onboarded and closed applications', () => {
  const rows = [row('open', false, 'APPLIED'), row('onboarded', false, 'ONBOARDED'),
    row('closed', true, null), row('future', true, null, true)]
  assert.deepEqual(rows.filter(r => candidateMatchesTab(r, 'inProgress')).map(r => r.id), ['open'])
  assert.deepEqual(rows.filter(r => candidateMatchesTab(r, 'onboarded')).map(r => r.id), ['onboarded'])
  assert.deepEqual(rows.filter(r => candidateMatchesTab(r, 'closed')).map(r => r.id), ['closed', 'future'])
  assert.deepEqual(rows.filter(r => candidateMatchesTab(r, 'future')).map(r => r.id), ['future'])
})

test('filters combine across columns and sorting applies before pagination', () => {
  const rows = [row('Zara', false, 'APPLIED'), row('Ada', false, 'APPLIED'), row('Beth', false, 'APPLIED')]
  rows[2].current_location = 'Paris'
  const result = filterCandidates(rows, { current_location: 'lond', job_title: 'eng',
    order_by: 'name', order: 1, page_num: 1, page_size: 1 })
  assert.equal(result.total_count, 2)
  assert.deepEqual(result.data_list.map(r => r.name), ['Ada'])
  assert.equal(filterCandidates(rows, { name: 'Ada', current_location: 'Paris' }).total_count, 0)
  assert.equal(filterCandidates(rows, { potential_future_hire: 'yes' }).total_count, 0)
})

test('every searchable column filters and sorts candidate rows', () => {
  const first = row('Ada', true, null, true)
  const second = row('Zara', true, null, false)
  Object.assign(first, { email: 'a@example.test', phone: '+1', current_location: 'Athens', job_title: 'Architect',
    created_at: '2024-01-01', applied_on: '2024-01-01', application_stage: 'Applied',
    rejected_stage: 'Applied', potential_future_hire: 'No', job_status: 2, job_status_label: 'Abierto', job_department: 'Accounting' })
  Object.assign(second, { email: 'z@example.test', phone: '+9', current_location: 'Zurich', job_title: 'Writer',
    created_at: '2026-01-01', applied_on: '2026-01-01', application_stage: 'Screening',
    rejected_stage: 'Screening', potential_future_hire: 'Yes', job_status_label: 'Cerrado', job_department: 'Engineering' })
  for (const key of ['name', 'email', 'phone', 'current_location', 'job_title', 'applied_on',
    'job_status_label', 'job_department', 'application_stage', 'rejected_stage', 'potential_future_hire']) {
    const result = filterCandidates([second, first], { [key]: first[key] })
    assert.deepEqual(result.data_list.map(item => item.id), ['Ada'], key)
    const sorted = filterCandidates([second, first], { order_by: key, order: 1 })
    assert.deepEqual(sorted.data_list.map(item => item.id), ['Ada', 'Zara'], key)
    if (key === 'job_status_label' || key === 'job_department') {
      assert.deepEqual(filterCandidates([first, second], { order_by: key, order: -1 }).data_list.map(item => item.id),
        ['Zara', 'Ada'], key)
    }
  }
})

test('job columns follow the job title on the shared table for every tab', () => {
  const component = parse(readFileSync(new URL('../src/views/candidates/index.vue', import.meta.url), 'utf8')).descriptor
  assert.match(component.template.content, /v-for="tab in tabs"[\s\S]*?:columns="columns"/)
  assert.match(component.scriptSetup.content, /prop: 'job_title'[\s\S]*?prop: 'job_status_label'[\s\S]*?prop: 'job_department'[\s\S]*?activeTab\.value/)
  for (const [tab, candidate] of [
    ['inProgress', row('open', false, 'APPLIED')],
    ['onboarded', row('onboarded', false, 'ONBOARDED')],
    ['closed', row('closed', true, null)],
    ['future', row('future', true, null, true)]
  ]) {
    const rows = [candidate].filter(item => candidateMatchesTab(item, tab))
    assert.equal(filterCandidates(rows, { job_status_label: 'open', job_department: 'engineer' }).total_count, 1, tab)
  }
})
