import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from '@vue/compiler-sfc'
import axios from 'axios'
import ts from 'typescript'
import { parseTalentPoolPage, parseTalentPoolSearch, searchReason } from '../src/views/talentPool/directory.ts'
import * as names from '../src/router/routerName.ts'

const row = { id: 'abc123', name: 'Example', email: 'person@example.test', phone: '+1 555',
  current_location: 'London', resume_name: 'cv.pdf', ai_evaluation: 'STRONG HIRE', cv_title: 'Engineering Manager' }
const result = (page, rows = [row]) => ({ page_num: page, total_count: 21, data_list: rows })

test('validates paginated responses and keeps only candidate fields', () => {
  const parsed = parseTalentPoolPage(result(1, [{ ...row, job_id: 'private' }]), 1, 20)
  assert.deepEqual(parsed, { candidates: [row], total: 21 })
  for (const value of [
    result(2), { ...result(1), total_count: -1 }, { ...result(1), data_list: [row, row] },
    result(1, [{ ...row, id: '../bad' }]), result(1, [{ ...row, email: null }]), result(1, [{ ...row, cv_title: 1 }]),
    result(1, Array(21).fill(row)), null
  ]) {
    assert.throws(() => parseTalentPoolPage(value, 1, 20))
  }
  assert.equal(parseTalentPoolPage(result(1, [{ ...row, cv_title: null }]), 1, 20).candidates[0].cv_title, null)
})

test('the sidebar route is always registered and requires jpc', () => {
  const source = readFileSync('src/router/modules/jobPosition.ts', 'utf8')
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const routes = () => {
    const module = { exports: {} }
    const dependencies = {
      '@/hooks/useLocale': { useLocale: () => ({ $t: key => key }) },
      '../routerName': names,
      '@/enums/userPermission': { UserPermissionEnum: { JPC: 'jpc' } }
    }
    new Function('require', 'module', 'exports', code)(id => dependencies[id], module, module.exports)
    return module.exports.default
  }
  const route = routes().find(item => item.name === names.ROUTER_TALENT_POOL)
  const evaluations = routes().find(item => item.name === names.ROUTER_EVALUATIONS)
  const interviews = routes().find(item => item.name === names.ROUTER_MY_INTERVIEWS)
  assert.equal(route.path, '/talent-pool')
  assert.equal(route.meta.permissionCode, 'jpc')
  assert.notEqual(route.meta.public, true)
  assert.ok(route.meta.index > evaluations.meta.index && route.meta.index < interviews.meta.index)
  assert.notEqual(route.meta.icon, routes().find(item => item.name === names.ROUTER_CANDIDATES).meta.icon)
  for (const suffix of ['', '-active']) {
    assert.match(readFileSync(`src/assets/svgs/${route.meta.icon}${suffix}.svg`, 'utf8'), /<svg\b/)
  }
  assert.match(readFileSync('src/config/talentPool.ts', 'utf8'), /VITE_TALENT_POOL_SEARCH_ENABLED === 'true'/)
})

test('Talent Pool separates directory and AI search into tabs', () => {
  const source = readFileSync('src/views/talentPool/index.vue', 'utf8')
  const template = parse(source).descriptor.template.content
  const candidateColumns = source.match(/const candidateColumns = computed[\s\S]*?\n\]\)/)?.[0]
  const searchColumns = source.match(/const searchColumns = computed[\s\S]*?\n\]\)/)?.[0]
  assert.ok(candidateColumns)
  assert.ok(searchColumns)
  const columns = [...candidateColumns.matchAll(/prop: '([^']+)'/g)].map(match => match[1])
  assert.deepEqual(columns, ['name', 'email', 'phone', 'current_location', 'ai_evaluation', 'cv_title', 'resume_name'])
  assert.equal((template.match(/#cv_title=/g) || []).length, 2)
  assert.match(template, /ref="candidateTable"/)
  assert.match(template, /<EspTable :columns="searchColumns"/)
  assert.doesNotMatch(template, /<el-table(?:-column)?\b/)
  assert.doesNotMatch(template, /<el-card v-else/)
  assert.match(template, /talentPool\.searchUnavailable/)
  assert.match(template, /:disabled="!searchEnabled \|\| searchBusy"/)
  assert.match(template, /<el-input v-if="searchMode === 'text'"/)
  assert.match(template, /<el-select v-else/)
  assert.match(template, /<el-tabs/)
  assert.match(source, /ref<'directory' \| 'search'>\('search'\)/)
  assert.doesNotMatch(template, /router-link/)
  assert.match(template, /talentPool\.freeTextMode/)
  assert.match(template, /talentPool\.openJobMode/)
  assert.match(searchColumns, /talentPool\.reason/)
  assert.doesNotMatch(searchColumns, /talentPool\.(explanation|evidence)/)
  assert.match(source, /\.search-panel\s*\{[^}]*flex-shrink:\s*0/s)
  for (const locale of ['en_US', 'de_DE', 'es_ES', 'fr_FR', 'pt_PT', 'zh_CN']) {
    const text = readFileSync(`src/language/modules/${locale}.ts`, 'utf8')
    assert.match(text, /talentPool:\s*\{.+aiSearch:.+aiEvaluation:.+reason:.+title:.+searchUnavailable:.+loadError:.+freeTextMode:.+openJobMode:/s)
  }
})

test('search assessment displays only the explanation with at most eight sentences', () => {
  const reason = searchReason('One. Two. Three. Four. Five. Six. Seven. Eight. Nine.')
  assert.match(reason, /Eight\./)
  assert.doesNotMatch(reason, /Nine\./)
  assert.equal(searchReason('Relevant experience.'), 'Relevant experience.')
})

test('search status validation accepts the public view and rejects malformed results', () => {
  const view = {
    job_id: null, status: 'SUCCEEDED', stage: 'VALIDATING_RESULTS', failure: null,
    results: [{ candidate: row, explanation: 'Relevant experience' }]
  }
  assert.deepEqual(parseTalentPoolSearch(view), view)
  for (const invalid of [
    { ...view, status: 'UNKNOWN' },
    { ...view, results: [{ ...view.results[0], candidate: { ...row, cv_title: 123 } }] },
    { ...view, results: [{ ...view.results[0], candidate: { ...row, id: '../bad' } }] },
    { ...view, results: Array(11).fill(view.results[0]) },
    { ...view, failure: 'INTERNAL_ERROR' },
    { ...view, status: 'FAILED' },
    { ...view, job_id: '../bad' }
  ]) {
    assert.throws(() => parseTalentPoolSearch(invalid))
  }
  const withoutTitle = { ...view, results: [{ ...view.results[0], candidate: { ...row, cv_title: null } }] }
  assert.equal(parseTalentPoolSearch(withoutTitle).results[0].candidate.cv_title, null)
})

test('only the search endpoint missing-job response is treated as an unavailable search', () => {
  const source = readFileSync('src/api/modules/talentPool.ts', 'utf8')
  const ast = ts.createSourceFile('api.ts', source, ts.ScriptTarget.Latest, true)
  const statement = ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === 'isTalentPoolSearchNotFound'))
  assert.ok(statement)
  const code = ts.transpileModule(`${statement.getText(ast).replace('export ', '')}; return isTalentPoolSearchNotFound`, {}).outputText
  const isNotFound = new Function('axios', code)(axios)
  const response = { status: 404, data: { code: 1001, success: false, message: 'Talent Pool search not found' } }
  const error = data => ({ isAxiosError: true, response: data })
  assert.equal(isNotFound(error(response)), true)
  assert.equal(isNotFound(error({ ...response, data: {} })), false)
  assert.equal(isNotFound(error({ ...response, status: 500 })), false)
  assert.equal(isNotFound(new Error('network failure')), false)
})

test('missing searches clear saved state while transient errors remain retryable', async () => {
  const script = parse(readFileSync('src/views/talentPool/index.vue', 'utf8')).descriptor.scriptSetup.content
  const ast = ts.createSourceFile('pool.ts', script, ts.ScriptTarget.Latest, true)
  const statement = ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === 'pollSearch'))
  assert.ok(statement)
  const code = ts.transpileModule(`let disposed = false; ${statement.getText(ast)}; return pollSearch`, {}).outputText
  const searchId = { value: 'old' }, searchStatus = { value: { status: 'RUNNING' } }
  const searchError = { value: false }, searchNotFound = { value: false }, saved = []
  let failure = { missing: true }
  const poll = new Function('searchId', 'searchStatus', 'searchError', 'searchNotFound',
    'getTalentPoolSearch', 'parseTalentPoolSearch', 'schedulePoll', 'isTalentPoolSearchNotFound', 'storeSearchId', code)(
    searchId, searchStatus, searchError, searchNotFound, async () => { throw failure },
    value => value, () => {}, error => error.missing === true, id => saved.push(id))
  await poll('old')
  assert.equal(searchId.value, '')
  assert.equal(searchStatus.value, null)
  assert.equal(searchNotFound.value, true)
  assert.equal(searchError.value, false)
  assert.deepEqual(saved, [''])
  searchId.value = 'new'
  searchStatus.value = { status: 'RUNNING' }
  failure = new Error('network failure')
  await poll('new')
  assert.equal(searchId.value, 'new')
  assert.equal(searchStatus.value.status, 'RUNNING')
  assert.equal(searchError.value, true)
  assert.equal(searchNotFound.value, false)
  assert.deepEqual(saved, [''])
})

test('out-of-order page responses cannot replace the latest Talent Pool request', async () => {
  const source = readFileSync('src/views/talentPool/index.vue', 'utf8')
  const script = parse(source).descriptor.scriptSetup.content
  const ast = ts.createSourceFile('pool.ts', script, ts.ScriptTarget.Latest, true)
  const statement = ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === 'loadCandidates'))
  assert.ok(statement)
  const code = ts.transpileModule(`let requestId = 0; let disposed = false; ${statement.getText(ast)}; return loadCandidates`, {}).outputText
  const loading = { value: false }, loadError = { value: false }
  const pending = []
  const load = new Function('loading', 'loadError', 'getTalentPoolCandidates', 'parseTalentPoolPage', code)(
    loading, loadError,
    (page, size, filters) => new Promise((resolve, reject) => pending.push({ resolve, reject, filters })), parseTalentPoolPage)
  const first = load({ page_num: 1, page_size: 20 })
  const second = load({ page_num: 2, page_size: 20, cv_title: 'manager', order_by: 'cv_title', order: 1 })
  assert.deepEqual(pending[1].filters, { cv_title: 'manager', order_by: 'cv_title', order: 1 })
  pending[1].resolve({ success: true, result: result(2, [{ ...row, id: 'new' }]) })
  const newest = await second
  pending[0].resolve({ success: true, result: result(1) })
  await assert.rejects(first, /Superseded talent pool request/)
  assert.equal(newest.result.data_list[0].id, 'new')
  assert.equal(newest.result.page_num, 2)
  assert.equal(newest.result.total_count, 21)
  assert.equal(loading.value, false)
  assert.equal(loadError.value, false)
  const third = load({ page_num: 3, page_size: 20 })
  pending[2].reject(new Error('network failure'))
  await assert.rejects(third, /network failure/)
  assert.equal(loadError.value, true)
})

test('CV download uses the selected candidate, validates the response and reports failures', async () => {
  const script = parse(readFileSync('src/views/talentPool/index.vue', 'utf8')).descriptor.scriptSetup.content
  const ast = ts.createSourceFile('pool.ts', script, ts.ScriptTarget.Latest, true)
  const statement = ast.statements.find(node => ts.isVariableStatement(node)
    && node.declarationList.declarations.some(declaration => declaration.name.getText(ast) === 'download'))
  assert.ok(statement)
  const code = ts.transpileModule(`let disposed = false; ${statement.getText(ast)}; return download`, {}).outputText
  const downloading = { value: '' }
  const saved = [], errors = [], ids = []
  let response = new Blob(['cv'], { type: 'application/octet-stream' })
  const download = new Function('downloading', 'getTalentPoolResume', 'saveAs', 'ElMessage', '$t', code)(
    downloading, async id => { ids.push(id); return response },
    (blob, filename) => saved.push({ blob, filename }), { error: message => errors.push(message) }, key => key)
  await download(row)
  assert.deepEqual(ids, ['abc123'])
  assert.equal(saved[0].filename, 'cv.pdf')
  assert.equal(downloading.value, '')
  response = new Blob(['error'], { type: 'application/json' })
  await download(row)
  assert.equal(saved.length, 1)
  assert.deepEqual(errors, ['candidatePipeline.resumeError'])
  assert.equal(downloading.value, '')
})
