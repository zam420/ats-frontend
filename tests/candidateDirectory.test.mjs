import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { compile, createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { candidateMatchesTab, filterCandidates, filterDirectoryRows, candidateStageColors } from '../src/views/candidates/directory.ts'
import { evaluationEnumKey, evaluationScheduleValues } from '../src/views/jobPosition/evaluationProgress.ts'
import moment from 'moment'
import ExcelJS from 'exceljs'
import { createDirectoryWorkbook } from '../src/views/candidates/export.ts'
import { withOptionalBrand } from '../src/router/brandRoutes.ts'
import * as routerNames from '../src/router/routerName.ts'

const row = (id, closed, stage, future = false) => ({
  id, job_id: 'job-42', name: id, email: `${id}@example.test`, phone: '+44 123', current_location: 'London',
  resume_name: 'cv.pdf', job_title: 'Engineer', job_status: 1, job_status_label: 'Open',
  job_department: 'Engineering', created_at: '2026-01-03T10:00:00',
  closed, stage_name: 'Applied', stage_type: stage, closed_at_stage_name: 'Screening',
  closed_at_stage_type: 'SCREENING', closed_reason: 'Not suitable', consider_for_other_openings: future,
  applied_on: '2026-01-03', application_stage: 'Applied', rejected_stage: 'Screening',
  rejection_reason: 'Not suitable', potential_future_hire: future ? 'Yes' : 'No'
})

test('candidates and talent pool sidebar links require the same jpc permission', () => {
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
  assert.ok(visible(['jpc']).includes(routerNames.ROUTER_TALENT_POOL))
  assert.ok(!visible(['jps']).includes(routerNames.ROUTER_TALENT_POOL))
  assert.ok(visible(['jpc', 'jps']).includes(routerNames.ROUTER_TALENT_POOL))
  assert.ok(visible(['jpc']).includes(routerNames.ROUTER_EVALUATIONS))
  assert.ok(!visible(['jps']).includes(routerNames.ROUTER_EVALUATIONS))
  const candidates = module.exports.default.find(item => item.name === routerNames.ROUTER_CANDIDATES)
  const talentPool = module.exports.default.find(item => item.name === routerNames.ROUTER_TALENT_POOL)
  const evaluations = module.exports.default.find(item => item.name === routerNames.ROUTER_EVALUATIONS)
  assert.equal(talentPool.meta.permissionCode, candidates.meta.permissionCode)
  assert.notEqual(talentPool.meta.public, true)
  assert.ok(evaluations.meta.index > candidates.meta.index)
})

test('all-jobs evaluations filter and sort every displayed field within each tab', async () => {
  const source = readFileSync(new URL('../src/views/evaluations/index.vue', import.meta.url), 'utf8')
  const descriptor = parse(source).descriptor
  const script = descriptor.scriptSetup.content
  const tree = ts.createSourceFile('evaluations.ts', script, ts.ScriptTarget.Latest, true)
  const declarations = tree.statements.filter(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => ['tabs', 'columns', 'searchable', 'loadEvaluations', 'exportEvaluations'].includes(declaration.name.getText(tree))))
  assert.equal(declarations.length, 5)
  const code = ts.transpileModule(`let evaluations: Promise<EvaluationDirectoryItem[]> | undefined;\n${declarations.map(node => node.getText(tree)).join('\n')}\nreturn { tabs, columns, loadEvaluations, exportEvaluations };`, {}).outputText
  const item = (id, closed, values) => ({
    id, job_id: `job-${id}`, closed, onboarded: false, first_name: id, last_name: 'Person', preferred_name: null,
    email: `${id}@example.test`, created_at: '2025-01-01T10:00:00', round_name: 'Alpha',
    interviewers: ['Alice', 'Bob'], status_name: 'SCHEDULED', decision: 0, evaluations_completed: false,
    evaluation_decision_pending: false, phone: '+1',
    scheduled_at: '2025-12-01T10:00:00Z', duration_minutes: 9, location_type: 'ONLINE',
    current_location: 'Athens', resume_name: 'cv.pdf', job_title: 'Architect', job_status: 1,
    job_department: 'Accounting', closed_at_stage_name: null, closed_at_stage_type: null, closed_reason: null,
    consider_for_other_openings: null, ...values
  })
  const first = item('Ada', false, {})
  const second = item('Zara', false, { created_at: '2026-01-01T10:00:00', round_name: 'Zeta',
    interviewers: ['Zoe'], status_name: 'COMPLETED', decision: 1, phone: '+9',
    scheduled_at: '2026-01-02T10:00:00Z', duration_minutes: 120, location_type: 'ONSITE',
    current_location: 'Zurich', job_title: 'Writer', job_status: 2, job_department: 'Engineering' })
  const rejected = item('Rejected', true, { status_name: 'COMPLETED', decision: 1, closed_at_stage_name: 'Screening',
    closed_at_stage_type: 'SCREENING', closed_reason: 'Availability', consider_for_other_openings: true })
  const cancelled = item('Cancelled', true, { status_name: 'CANCELLED' })
  const rejectedScheduled = item('RejectedScheduled', true, { status_name: 'AWAITING_FEEDBACK', location_type: 'ONSITE' })
  const onboarded = item('Onboarded', false, { onboarded: true })
  const both = item('Both', true, { onboarded: true })
  const activeTab = { value: 'active' }
  const tables = { value: [{ tableData: [] }] }
  const pendingRequests = { value: 0 }
  const hasLoaded = { value: false }
  const exporting = { value: false }
  const downloads = []
  const translations = { 'candidatePipeline.scheduled': 'Abierto', 'candidatePipeline.completed': 'Cerrado',
    'candidatePipeline.locationOnline': 'Alpha', 'candidatePipeline.locationOnsite': 'Zulu',
    'candidatePipeline.hire': 'Accept', 'candidatePipeline.noHire': 'Reject',
    'candidatePipeline.yes': 'Yes', 'candidatePipeline.no': 'No',
    'jobStatusEnum.open': 'Abierto', 'jobStatusEnum.closed': 'Cerrado' }
  const load = new Function('activeTab', 'getEvaluationDirectory', 'filterDirectoryRows', 'moment', 'DATE_FORMAT',
    '$t', 'evaluationEnumKey', 'evaluationScheduleValues', 'statusKeys', 'ElMessage', 'computed', 'candidateStageColors',
    'tables', 'pendingRequests', 'hasLoaded', 'exporting', 'createDirectoryWorkbook', 'saveAs', code)(
    activeTab, async () => ({ success: true, result: [second, rejected, cancelled, rejectedScheduled, onboarded, both, first] }), filterDirectoryRows,
    moment, 'YYYY-MM-DD', (key, values) => key === 'candidatePipeline.durationMinutes' ? `${values.count} min` : translations[key] ?? key, evaluationEnumKey, evaluationScheduleValues,
    ['jobStatusEnum.draft', 'jobStatusEnum.open', 'jobStatusEnum.closed'], { error: assert.fail },
    fn => ({ get value() { return fn() } }), candidateStageColors, tables, pendingRequests, hasLoaded, exporting,
    createDirectoryWorkbook, (blob, filename) => downloads.push({ blob, filename }))
  const commonColumns = [
    'name', 'email', 'round_name', 'interviewer_names', 'evaluation_status', 'evaluation_decision',
    'evaluation_schedule', 'evaluation_location_type', 'evaluation_duration',
    'phone', 'current_location', 'resume_name', 'job_title', 'job_status_label', 'job_department', 'applied_on'
  ]
  assert.deepEqual(load.tabs.map(tab => [tab.name, tab.label]), [
    ['active', 'projectStatusEnum.active'], ['onboarded', 'candidateDirectory.onboarded'], ['closed', 'candidateDirectory.closed']
  ])
  assert.deepEqual(load.columns.value.map(column => column.prop), commonColumns)
  for (const column of load.columns.value) {
    assert.equal(column.filter === false, ['resume_name', 'evaluation_duration'].includes(column.prop), column.prop)
    assert.equal(column.sortable === false, column.prop === 'resume_name', column.prop)
  }
  for (const [key, value] of Object.entries({
    name: 'Ada', email: 'Ada@', applied_on: '2025-01-01', round_name: 'Alpha',
    interviewer_names: 'Bob', evaluation_status: 'Abierto', evaluation_decision: 'Accept',
    evaluation_schedule: new Date(first.scheduled_at).toLocaleString(), evaluation_location_type: 'Alpha',
    phone: '+1', current_location: 'Athens', job_title: 'Architect', job_status_label: 'Abierto', job_department: 'Accounting'
  })) {
    const result = (await load.loadEvaluations({ [key]: value })).result
    assert.deepEqual(result.data_list.map(row => row.id), ['Ada'], key)
    const sorted = (await load.loadEvaluations({ order_by: key, order: 1 })).result
    assert.deepEqual(sorted.data_list.map(row => row.id), ['Ada', 'Zara'], key)
  }
  assert.deepEqual((await load.loadEvaluations({ order_by: 'evaluation_duration', order: 1 })).result.data_list.map(row => row.id), ['Ada', 'Zara'])
  assert.deepEqual((await load.loadEvaluations({ order_by: 'evaluation_duration', order: -1 })).result.data_list.map(row => row.id), ['Zara', 'Ada'])
  assert.equal((await load.loadEvaluations({ evaluation_duration: 'not searchable' })).result.total_count, 2)
  first.decision = null
  first.evaluations_completed = true
  first.evaluation_decision_pending = true
  assert.equal((await load.loadEvaluations({ name: 'Ada' })).result.data_list[0].evaluation_decision, 'candidatePipeline.pending')
  assert.deepEqual((await load.loadEvaluations({ evaluation_decision: 'candidatePipeline.pending' })).result.data_list.map(row => row.id), ['Ada'])
  first.evaluation_decision_pending = false
  assert.equal((await load.loadEvaluations({ name: 'Ada' })).result.data_list[0].evaluation_decision, '-')
  first.decision = 0
  first.evaluations_completed = false
  activeTab.value = 'onboarded'
  onboarded.decision = null
  onboarded.evaluations_completed = true
  onboarded.evaluation_decision_pending = true
  assert.equal((await load.loadEvaluations({ name: 'Onboarded' })).result.data_list[0].evaluation_decision, '-')
  assert.deepEqual(load.columns.value.map(column => column.prop), commonColumns)
  assert.deepEqual((await load.loadEvaluations({})).result.data_list.map(row => row.id), ['Onboarded', 'Both'])
  activeTab.value = 'closed'
  assert.deepEqual(load.columns.value.map(column => column.prop),
    [...commonColumns, 'rejected_stage', 'rejection_reason', 'potential_future_hire'])
  const rejectedRows = (await load.loadEvaluations({})).result.data_list
  assert.deepEqual(rejectedRows.map(row => row.id), ['Rejected', 'Cancelled', 'RejectedScheduled', 'Both'])
  assert.equal(rejectedRows[0].round_name, 'Alpha')
  assert.equal(rejectedRows[0].interviewer_names, 'Alice, Bob')
  assert.equal(rejectedRows[0].evaluation_status, 'Cerrado')
  assert.equal(rejectedRows[0].evaluation_decision, 'Reject')
  assert.equal(rejectedRows[0].evaluation_schedule, new Date(rejected.scheduled_at).toLocaleString())
  assert.equal(rejectedRows[0].evaluation_location_type, 'Alpha')
  assert.equal(rejectedRows[0].evaluation_duration, '9 min')
  assert.equal(rejectedRows[0].rejected_stage, 'Screening')
  assert.equal(rejectedRows[0].rejection_reason, 'Availability')
  assert.equal(rejectedRows[0].potential_future_hire, 'Yes')
  for (const [key, value] of Object.entries({ rejected_stage: 'Screening', rejection_reason: 'Availability', potential_future_hire: 'Yes' })) {
    assert.deepEqual((await load.loadEvaluations({ [key]: value })).result.data_list.map(row => row.id), ['Rejected'], key)
    assert.equal((await load.loadEvaluations({ order_by: key, order: -1 })).result.data_list[0].id, 'Rejected', key)
  }
  for (const row of rejectedRows.slice(1, 2)) {
    assert.equal(row.evaluation_schedule, '')
    assert.equal(row.evaluation_location_type, '')
    assert.equal(row.evaluation_duration, '')
  }
  assert.deepEqual((await load.loadEvaluations({ evaluation_location_type: 'Zulu' })).result.data_list.map(row => row.id), ['RejectedScheduled'])
  assert.deepEqual((await load.loadEvaluations({ order_by: 'evaluation_schedule', order: -1 })).result.data_list.map(row => row.id),
    ['Rejected', 'RejectedScheduled', 'Both', 'Cancelled'])
  assert.deepEqual((await load.loadEvaluations({ order_by: 'evaluation_duration', order: -1 })).result.data_list.map(row => row.id),
    ['Rejected', 'RejectedScheduled', 'Both', 'Cancelled'])
  for (const [tab, expected] of [['active', 'Zara'], ['onboarded', 'Onboarded'], ['closed', 'RejectedScheduled']]) {
    activeTab.value = tab
    const visible = (await load.loadEvaluations({ order_by: 'name', order: -1, page_num: 1, page_size: 1 })).result.data_list
    assert.deepEqual(visible.map(row => row.id), [expected])
    tables.value[0].tableData = visible
    await load.exportEvaluations()
    const download = downloads.at(-1)
    assert.equal(download.filename, `Evaluations - ${load.tabs.find(item => item.name === tab).label}.xlsx`)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(Buffer.from(await download.blob.arrayBuffer()))
    const sheet = workbook.getWorksheet('Evaluations')
    assert.deepEqual(sheet.getRow(1).values.slice(1), load.columns.value.map(column => column.label))
    assert.deepEqual(sheet.getRow(2).values.slice(1), load.columns.value.map(column => String(visible[0][column.prop] ?? '')))
    assert.equal(sheet.rowCount, 2)
    assert.equal(exporting.value, false)
  }
  pendingRequests.value = 1
  await load.exportEvaluations()
  assert.equal(downloads.length, 3)
  pendingRequests.value = 0
  hasLoaded.value = false
  await load.exportEvaluations()
  assert.equal(downloads.length, 3)
  hasLoaded.value = true
  exporting.value = true
  await load.exportEvaluations()
  assert.equal(downloads.length, 3)
  exporting.value = false

  activeTab.value = 'active'
  first.first_name = '=1+2'
  tables.value[0].tableData = (await load.loadEvaluations({ email: 'Ada@' })).result.data_list
  await load.exportEvaluations()
  let workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Buffer.from(await downloads.at(-1).blob.arrayBuffer()))
  assert.equal(workbook.getWorksheet('Evaluations').getCell('A2').value, '=1+2 Person')
  assert.equal(workbook.getWorksheet('Evaluations').rowCount, 2)

  tables.value[0].tableData = (await load.loadEvaluations({ email: 'missing' })).result.data_list
  await load.exportEvaluations()
  workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(Buffer.from(await downloads.at(-1).blob.arrayBuffer()))
  assert.equal(workbook.getWorksheet('Evaluations').rowCount, 1)
  assert.deepEqual(workbook.getWorksheet('Evaluations').getRow(1).values.slice(1), load.columns.value.map(column => column.label))
  assert.match(descriptor.template.content, /:disabled="!tables\.length \|\| !hasLoaded \|\| pendingRequests > 0"/)
  assert.match(script, /prop: 'resume_name'[^}]*filter: false[^}]*sortable: false/)
  assert.match(descriptor.template.content, /query: \{ from: 'evaluations' \}/)
})

test('evaluations export reports errors and clears its loading state', async () => {
  const script = parse(readFileSync(new URL('../src/views/evaluations/index.vue', import.meta.url), 'utf8')).descriptor.scriptSetup.content
  const tree = ts.createSourceFile('evaluations.ts', script, ts.ScriptTarget.Latest, true)
  const declaration = tree.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(item => item.name.getText(tree) === 'exportEvaluations'))
  assert.ok(declaration)
  const code = ts.transpileModule(`${declaration.getText(tree)}\nreturn exportEvaluations;`, {}).outputText
  const error = new Error('Workbook failed')
  const messages = []
  const logged = []
  const exporting = { value: false }
  const exportEvaluations = new Function('tables', 'exporting', 'pendingRequests', 'hasLoaded', 'columns', 'tabs',
    'activeTab', 'createDirectoryWorkbook', 'saveAs', '$t', 'ElMessage', 'console', code)(
    { value: [{ tableData: [] }] }, exporting, { value: 0 }, { value: true }, { value: [] },
    [{ name: 'active', label: 'Active' }], { value: 'active' },
    () => { throw error }, () => assert.fail('Unexpected download'), key => key,
    { error: message => messages.push(message) }, { error: (...args) => logged.push(args) })
  await exportEvaluations()
  assert.deepEqual(messages, ['evaluationDirectory.exportError'])
  assert.deepEqual(logged, [['Failed to export evaluations', error]])
  assert.equal(exporting.value, false)
})

test('job evaluation table displays the same schedule columns without filtering or sorting', () => {
  const component = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor
  const script = component.scriptSetup.content
  for (const prop of ['evaluation_schedule', 'evaluation_location_type', 'evaluation_duration']) {
    assert.match(script, new RegExp(`prop: '${prop}'[^}]*filter: false[^}]*sortable: false`))
    assert.match(component.template.content, new RegExp(`#${prop}="\\{ row \\}"[^]*?evaluationScheduleValues\\(row, \\$t\\)\\.${prop}`))
  }
  assert.match(script, /prop: 'decision'[^]*?prop: 'evaluation_schedule'[^]*?prop: 'evaluation_location_type'[^]*?prop: 'evaluation_duration'/)
  for (const prop of ['closed_at_stage_name', 'closed_reason', 'consider_for_other_openings']) {
    assert.match(script, new RegExp(`prop: '${prop}'[^}]*filter: false[^}]*sortable: false`))
    assert.match(component.template.content, new RegExp(`#${prop}="\\{ row \\}"`))
  }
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
    rejected_stage: 'Applied', rejection_reason: 'Availability', potential_future_hire: 'No', job_status: 2, job_status_label: 'Abierto', job_department: 'Accounting' })
  Object.assign(second, { email: 'z@example.test', phone: '+9', current_location: 'Zurich', job_title: 'Writer',
    created_at: '2026-01-01', applied_on: '2026-01-01', application_stage: 'Screening',
    rejected_stage: 'Screening', rejection_reason: 'Experience', potential_future_hire: 'Yes', job_status_label: 'Cerrado', job_department: 'Engineering' })
  for (const key of ['name', 'email', 'phone', 'current_location', 'job_title', 'applied_on',
    'job_status_label', 'job_department', 'application_stage', 'rejected_stage', 'rejection_reason', 'potential_future_hire']) {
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

test('candidate closure tabs include the rejection reason in the correct column order', () => {
  const script = parse(readFileSync(new URL('../src/views/candidates/index.vue', import.meta.url), 'utf8')).descriptor.scriptSetup.content
  const tree = ts.createSourceFile('candidates.ts', script, ts.ScriptTarget.Latest, true)
  const declaration = tree.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(item => item.name.getText(tree) === 'columns'))
  const code = ts.transpileModule(`${declaration.getText(tree)}; return columns`, {}).outputText
  for (const tab of ['inProgress', 'onboarded', 'closed', 'future']) {
    const columns = new Function('activeTab', '$t', 'computed', code)({ value: tab }, key => key, fn => fn())
    const closure = columns.filter(column => ['rejected_stage', 'rejection_reason', 'potential_future_hire'].includes(column.prop))
    assert.deepEqual(closure.map(column => column.prop), ['closed', 'future'].includes(tab)
      ? ['rejected_stage', 'rejection_reason', 'potential_future_hire'] : [])
    if (closure.length) assert.deepEqual(closure.map(column => column.label),
      ['candidatePipeline.rejectedStage', 'candidateDirectory.rejectionReason', 'candidateDirectory.potentialFutureHire'])
  }
  assert.match(script, /rejection_reason:\s*candidate\.closed_reason\s*\|\|\s*'-'/)
})
