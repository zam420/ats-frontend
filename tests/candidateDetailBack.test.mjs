import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { join, resolve } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { compile, createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { createServer } from 'vite'
import ts from 'typescript'
import { closureAction } from '../src/views/jobPosition/candidateClosureAction.ts'
import { evaluationResultColor } from '../src/views/jobPosition/evaluationProgress.ts'

test('complete evaluation view templates compile', () => {
  for (const relativePath of ['../src/views/evaluations/index.vue', '../src/views/jobPosition/CandidatePipeline.vue']) {
    const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8')
    const { descriptor, errors } = parse(source, { filename: relativePath })
    assert.deepEqual(errors, [], relativePath)
    const result = compileTemplate({ source: descriptor.template.content, filename: relativePath,
      id: relativePath, compilerOptions: { expressionPlugins: ['typescript'] } })
    assert.deepEqual(result.errors, [], relativePath)
  }
})

test('closure actions use stage order, including custom stages and boundaries', () => {
  const stages = [
    { stage_type: 'HIRED', order: 40 },
    { stage_type: 'ONBOARDED', order: 60 },
    { stage_type: 'EVALUATING', order: 20 }
  ]
  for (const [type, order, expected] of [
    ['APPLIED', 10, undefined], ['EVALUATING', 20, undefined],
    ['CUSTOM', 30, 'cancelOffer'], ['HIRED', 40, 'notJoining'],
    ['CUSTOM', 50, 'notJoining'], ['ONBOARDED', 60, undefined], ['CUSTOM', 70, undefined]
  ]) {
    assert.equal(closureAction({ stage_type: type, order }, stages), expected)
  }
  assert.equal(closureAction({ stage_type: 'CUSTOM', order: 30 }, stages.slice(0, 2)), undefined)
  assert.equal(closureAction({ stage_type: 'CUSTOM', order: 50 }, [stages[0]]), undefined)
})

test('job application counts show a separate view link only for nonzero counts', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/index.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<template #application_count="\{ row \}">([\s\S]*?<\/router-link>[\s\S]*?<\/template>)[\s\S]*?<\/template>/)[1]
  const render = compile(`<div>${fragment}</div>`)
  for (const [status, count, id, showCount, showLink] of [
    [0, 3, 'job', false, false], ['DRAFT', 3, 'job', false, false],
    [1, 0, 'job', true, false], [2, 4, 'job', true, true], [1, 5, '', true, false]
  ]) {
    let target
    const app = createSSRApp({
      setup: () => ({ row: { id, status, application_count: count }, JobStatusEnum: { Draft: 0 },
        brandHref: (_, target) => target, router: {}, ROUTER_CANDIDATE_PIPELINE: 'job/pipeline' }),
      render
    })
    app.config.globalProperties.$t = key => key === 'button.view' ? 'View' : key
    app.component('RouterLink', defineComponent({
      props: ['to'],
      setup: (props, { slots }) => {
        target = props.to
        return () => h('a', slots.default?.())
      }
    }))
    const html = await renderToString(app)
    if (showCount) assert.match(html, new RegExp(`>\\s*(?:<!--[^>]*-->\\s*)?${count}`))
    else assert.doesNotMatch(html, new RegExp(`>\\s*${count}`))
    if (showLink) {
      assert.match(html, /<a[^>]*>View<\/a>/)
      assert.deepEqual(target, { name: 'job/pipeline', params: { jobId: id } })
    } else assert.doesNotMatch(html, /<a/)
  }
})

test('applications column disables filtering while retaining count sorting', () => {
  const source = readFileSync(new URL('../src/views/jobPosition/data/index.ts', import.meta.url), 'utf8')
  const tree = ts.createSourceFile('index.ts', source, ts.ScriptTarget.Latest, true)
  let column
  const visit = node => {
    if (ts.isObjectLiteralExpression(node) && node.properties.some(prop => ts.isPropertyAssignment(prop)
      && prop.name.getText(tree) === 'prop' && prop.initializer.getText(tree) === "'application_count'")) column = node
    ts.forEachChild(node, visit)
  }
  visit(tree)
  assert.ok(column)
  const get = name => column.properties.find(prop => ts.isPropertyAssignment(prop) && prop.name.getText(tree) === name)?.initializer.getText(tree)
  assert.equal(get('filter'), 'false')
  assert.notEqual(get('sortable'), 'false')
  const script = parse(readFileSync(new URL('../src/views/jobPosition/index.vue', import.meta.url), 'utf8')).descriptor.scriptSetup.content
  assert.match(script, /orderBy:\s*order_by/)
})

test('scheduled and awaiting-feedback rounds show Reschedule', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.template.content
  const button = template.match(/<el-button[^>]*@click="openSchedule\(round\)"[^>]*>[\s\S]*?<\/el-button>/)[0]
  const render = compile(`<div>${button}</div>`)
  for (const [status, label] of [[0, 'schedule'], [1, 'reschedule'], [3, 'reschedule'], [4, null]]) {
    const app = createSSRApp({
      setup: () => ({ editable: true, currentRound: { id: 'round' }, round: { id: 'round', status },
        saving: false, canSchedule: () => true }),
      render
    })
    app.config.globalProperties.$t = key => key
    app.component('ElButton', defineComponent({ setup: (_, { slots }) => () => h('button', slots.default?.()) }))
    const html = await renderToString(app)
    if (label) assert.match(html, new RegExp(`candidatePipeline\\.${label}`))
    else assert.doesNotMatch(html, /<button/)
  }
})

test('final hiring decision shows radio choices and requires a selection', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<div v-if="editable && evaluations\.can_decide && !currentRound"[^>]*>[\s\S]*?<\/div>/)[0]
  const render = compile(fragment)
  for (const [decision, saving, editable, canDecide, currentRound, visible, disabled] of [
    [null, false, true, true, null, true, true], [0, false, true, true, null, true, false],
    [1, false, true, true, null, true, false], [1, true, true, true, null, true, true],
    [null, false, false, true, null, false, true],
    [null, false, true, false, null, false, true], [null, false, true, true, {}, false, true]
  ]) {
    const app = createSSRApp({
      setup: () => ({ decision, saving, editable, evaluations: { can_decide: canDecide }, currentRound,
        decisionLabel: value => value === 0 ? 'Hire' : 'No Hire', openDecision: () => {} }),
      render
    })
    app.config.globalProperties.$t = key => key
    app.component('ElRadioGroup', defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }))
    app.component('ElRadio', defineComponent({ props: ['label'], setup: (props, { slots }) =>
      () => h('span', { 'data-value': props.label }, slots.default?.()) }))
    app.component('ElButton', defineComponent({ props: ['disabled'], setup: (props, { slots }) =>
      () => h('button', { disabled: props.disabled }, slots.default?.()) }))
    const html = await renderToString(app)
    if (!visible) { assert.doesNotMatch(html, /<button/); continue }
    assert.match(html, /candidatePipeline.finalHiringDecision/)
    assert.match(html, /data-value="0">Hire/)
    assert.match(html, /data-value="1">No Hire/)
    assert.match(html, /button.confirm/)
    assert.equal(/<button[^>]*disabled/.test(html), disabled)
  }
})

test('confirmed final hiring decision remains visible without editable controls', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<div v-else-if="evaluations\.decision !== null"[^>]*>[\s\S]*?<\/div>/)[0]
    .replace('v-else-if=', 'v-if=')
  for (const [decision, label] of [[0, 'Hire'], [1, 'No Hire'], [null, null]]) {
    const app = createSSRApp({
      setup: () => ({ evaluations: { decision }, decisionLabel: value => value === 0 ? 'Hire' : 'No Hire', evaluationResultColor }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    const html = await renderToString(app)
    if (label) {
      assert.match(html, /candidatePipeline.finalHiringDecision:/)
      assert.match(html, new RegExp(`<span class="result-tag" style="background-color:${evaluationResultColor(decision)};">${label}</span>`))
    } else assert.doesNotMatch(html, /candidatePipeline.finalHiringDecision/)
    assert.doesNotMatch(html, /<button|<input/)
  }
})

test('candidate cards show available hiring decisions as colored tags', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<div v-if="evaluationStageIndex >= 0 && index >= evaluationStageIndex && candidate\.evaluation && \(candidate\.evaluation\.decision !== null[^>]*>[\s\S]*?<\/div>/)[0]
  for (const [decision, index, label] of [[0, 2, 'candidatePipeline.hire'], [1, 3, 'candidatePipeline.noHire'], [null, 3, null], [0, 1, null]]) {
    const app = createSSRApp({
      setup: () => ({ candidate: { evaluation: { decision } }, stage: { stage_type: 'EVALUATING' }, evaluationStageIndex: 2, index, evaluationResultColor }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    const html = await renderToString(app)
    if (label) {
      assert.match(html, /candidatePipeline.hiringDecision:/)
      assert.ok(html.includes(`<span class="decision-tag" style="background-color:${evaluationResultColor(decision)};">${label}</span>`))
    } else assert.doesNotMatch(html, /decision-tag|candidatePipeline.hiringDecision/)
  }
})

test('candidate cards show pending decisions and their assignee only in the evaluation stage', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<div v-if="evaluationStageIndex >= 0 && index >= evaluationStageIndex && candidate\.evaluation && \(candidate\.evaluation\.decision !== null[^>]*>[\s\S]*?<\/div>/)[0]
  for (const [completed, pending, stageType, visible] of [
    [true, true, 'EVALUATING', true], [false, true, 'EVALUATING', false],
    [true, false, 'EVALUATING', false], [true, true, 'HIRED', false]
  ]) {
    const app = createSSRApp({
      setup: () => ({ candidate: { evaluation: { decision: null, evaluations_completed: completed,
        evaluation_decision_pending: pending, evaluation_decision_pending_on_user_name: 'Hiring Manager' } },
      stage: { stage_type: stageType }, evaluationStageIndex: 2, index: 2, evaluationResultColor }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    app.component('el-tooltip', defineComponent({ props: ['content'], setup: (props, { slots }) =>
      () => h('div', { 'data-content': props.content }, slots.default?.()) }))
    const html = await renderToString(app)
    if (visible) {
      assert.match(html, /class="decision-tag pending-decision-tag"[^>]*>candidatePipeline.pending/)
      assert.match(html, /data-content="Hiring Manager"/)
    } else assert.doesNotMatch(html, /candidatePipeline.pending|Hiring Manager/)
  }
})

test('job evaluation table shows decision tags and leaves undecided rows unstyled', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<template #decision="\{ row \}">[\s\S]*?<\/template>/)[0]
    .replace('<template #decision="{ row }">', '<span>').replace('</template>', '</span>')
  for (const [decision, completed, pending, label] of [
    [null, true, true, 'candidatePipeline.pending'], [null, false, true, '-'],
    [null, true, false, '-'], [0, true, false, 'candidatePipeline.hire'],
    [1, true, false, 'candidatePipeline.noHire']
  ]) {
    const app = createSSRApp({
      setup: () => ({ row: { decision, evaluations_completed: completed, evaluation_decision_pending: pending }, evaluationResultColor }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    const html = await renderToString(app)
    if (decision !== null) {
      assert.ok(html.includes(`<span class="decision-tag" style="background-color:${evaluationResultColor(decision)};">${label}</span>`))
    } else if (completed && pending) {
      assert.match(html, /class="decision-tag pending-decision-tag">candidatePipeline.pending/)
    } else {
      assert.match(html, /<span>-<\/span>/)
      assert.doesNotMatch(html, /decision-tag/)
    }
  }
})

test('evaluation directory shows the same decision tags without changing empty values', async () => {
  const template = parse(readFileSync(new URL('../src/views/evaluations/index.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<template #evaluation_decision="\{ row \}">[\s\S]*?<\/template>/)[0]
    .replace('<template #evaluation_decision="{ row }">', '<div>').replace('</template>', '</div>')
  for (const [decision, completed, pending, tab, label] of [
    [0, true, false, 'active', 'Hire'], [1, true, false, 'closed', 'No Hire'],
    [null, true, true, 'active', 'Pending'], [null, true, true, 'onboarded', '-'],
    [null, false, true, 'active', '-']
  ]) {
    const app = createSSRApp({
      setup: () => ({ activeTab: tab, evaluationResultColor, row: { decision, evaluations_completed: completed,
        evaluation_decision_pending: pending, evaluation_decision: label } }),
      render: compile(fragment)
    })
    const html = await renderToString(app)
    if (decision !== null) {
      assert.ok(html.includes(`<span class="decision-tag" style="background-color:${evaluationResultColor(decision)};">${label}</span>`))
    } else if (tab === 'active' && completed && pending) {
      assert.match(html, /class="decision-tag pending-decision-tag">Pending/)
    } else {
      assert.match(html, /<span>-<\/span>/)
      assert.doesNotMatch(html, /decision-tag/)
    }
  }
})

test('candidate cards show evaluation progress only from the evaluation stage onward', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<el-tooltip v-if="evaluationStageIndex >= 0 && index >= evaluationStageIndex && candidate\.evaluation"[\s\S]*?<\/el-tooltip>/)[0]
  for (const [index, evaluation, visible] of [
    [1, { round_results: [], completed_rounds: 1, total_rounds: 2 }, false],
    [2, { round_results: [], completed_rounds: 1, total_rounds: 2 }, true],
    [3, { round_results: [], completed_rounds: 1, total_rounds: 2 }, true],
    [3, null, false]
  ]) {
    const app = createSSRApp({
      setup: () => ({ index, evaluationStageIndex: 2, candidate: { evaluation },
        evaluationPercentage: () => 50, evaluationColor: () => '#166534' }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    app.component('ElTooltip', defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }))
    app.component('ElProgress', defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }))
    const html = await renderToString(app)
    assert.equal(html.includes('evaluation-progress'), visible)
    if (visible) assert.match(html, /1\/2/)
  }
})

test('schedule location labels follow the selected type', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<template v-if="dialogMode === 'schedule'">[\s\S]*?<\/template>/)[0]
  for (const [type, expected] of [['ONLINE', 'candidatePipeline.evaluationLink'], ['ONSITE', 'candidatePipeline.evaluationLocation']]) {
    const app = createSSRApp({
      setup: () => ({ dialogMode: 'schedule', form: { locationType: type, location: '' } }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    app.component('ElFormItem', defineComponent({ props: { label: String, required: Boolean }, setup: (props, { slots }) =>
      () => h('div', { 'data-label': props.label, 'data-required': String(props.required) }, [props.label, slots.default?.()]) }))
    app.component('ElRadioGroup', defineComponent({ setup: (_, { slots }) => () => h('div', slots.default?.()) }))
    app.component('ElRadio', defineComponent({ setup: (_, { slots }) => () => h('span', slots.default?.()) }))
    app.component('ElInput', defineComponent({ setup: () => () => h('input') }))
    const html = await renderToString(app)
    assert.ok(html.includes('candidatePipeline.evaluationLocationType'))
    assert.ok(html.includes(`data-label="${expected}" data-required="true"`))
    assert.match(html, /maxlength="1000"/)
  }
})

test('schedule rejects blank locations and submits trimmed values for both location types', () => {
  const script = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.scriptSetup.content
  const submit = script.match(/const submitDialog = \(\) => \{[\s\S]*?\r?\n\}\r?\nconst saveConflictResult/)[0]
    .replace(/\r?\nconst saveConflictResult$/, '')
  for (const type of ['ONLINE', 'ONSITE']) {
    for (const [location, valid] of [['', false], ['   \t', false], ['  Office  ', true], ['x'.repeat(1000), true], ['x'.repeat(1001), false]]) {
      const form = { scheduledAt: new Date('2026-11-25T10:00:00Z'), durationMinutes: 45, locationType: type, location }
      const calls = []
      const errors = []
      const invoke = new Function('dialogMode', 'selectedRound', 'form', 'ElMessage', '$t', 'mutate', 'scheduleEvaluation', 'props',
        `${submit}; submitDialog()`)
      invoke({ value: 'schedule' }, { value: 'round' }, form, { error: message => errors.push(message) },
        key => key, action => action(), (...args) => calls.push(args), { candidateId: 'candidate' })
      assert.equal(calls.length, valid ? 1 : 0, `${type}: ${location.length}`)
      assert.equal(errors.length, valid ? 0 : 1)
      if (valid) assert.deepEqual(calls[0], ['candidate', 'round', '2026-11-25T10:00:00.000Z', 45, type, location.trim()])
    }
  }
})

test('scheduled and interviewed rounds show copyable evaluation details beside duration', async () => {
  const parent = parse(readFileSync(new URL('../src/views/jobPosition/components/CandidateEvaluations.vue', import.meta.url), 'utf8')).descriptor.template.content
  assert.equal((parent.match(/<EvaluationScheduleDetails /g) ?? []).length, 2)
  const template = parse(readFileSync(new URL('../src/views/jobPosition/components/EvaluationScheduleDetails.vue', import.meta.url), 'utf8')).descriptor.template.content
  for (const [locationType, location, label] of [
    ['ONLINE', 'https://example.com/meeting', 'candidatePipeline.evaluationLink'],
    ['ONSITE', 'Office 101', 'candidatePipeline.evaluationLocation'],
    [null, null, 'candidatePipeline.evaluationLocation']
  ]) {
    const app = createSSRApp({
      setup: () => ({ duration: 60, locationType, location, copyLocation: () => {} }),
      render: compile(template)
    })
    app.config.globalProperties.$t = key => key
    app.component('Timer', defineComponent({ setup: () => () => null }))
    app.component('CopyDocument', defineComponent({ setup: () => () => h('svg') }))
    app.component('ElIcon', defineComponent({ setup: (_, { slots }) => () => h('span', slots.default?.()) }))
    app.component('ElTooltip', defineComponent({ setup: (_, { slots }) => () => h('div', [slots.content?.(), slots.default?.()]) }))
    const html = await renderToString(app)
    assert.ok(html.includes(label))
    assert.ok(html.includes(`class="location-tooltip">${location || '-'}</span>`))
    assert.match(html, /<button[^>]*><span><svg/)
    assert.equal(/<button[^>]*disabled/.test(html), !location)
  }
})

test('candidate Back returns to the source with its selected tab and brand', async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), 'ats-navigation-test-'))
  let server
  try {
    server = await createServer({
      configFile: false, logLevel: 'error', cacheDir,
      optimizeDeps: { noDiscovery: true },
      resolve: { alias: { '@': resolve('src') } },
      server: { middlewareMode: true }
    })

    const { candidateDetailBack, pipelineCandidateLink } = await server.ssrLoadModule('/src/views/jobPosition/candidateNavigation.ts')
    const directoryTab = { path: '/remotepeople/candidates', tab: 'future' }
    assert.deepEqual(candidateDetailBack('candidates', true, 'remotepeople', 'job', directoryTab, false), {
      name: 'candidates', params: { boardPath: 'remotepeople' }, state: { atsSelectedTab: directoryTab }
    })
    for (const tab of ['active', 'onboarded', 'closed']) {
      const evaluationsTab = { path: '/remotepeople/evaluations', tab }
      assert.deepEqual(candidateDetailBack('evaluations', true, 'remotepeople', 'job', evaluationsTab, false), {
        name: 'evaluations', params: { boardPath: 'remotepeople' }, state: { atsSelectedTab: evaluationsTab }
      })
    }
    const pipelineTab = { path: '/remotepeople/job/pipeline/job', tab: 'rejected' }
    assert.deepEqual(candidateDetailBack(undefined, true, 'remotepeople', 'job', pipelineTab, true), {
      name: 'job/pipeline', params: { boardPath: 'remotepeople', jobId: 'job' },
      state: { candidatePipelineFromSidebar: true, atsSelectedTab: pipelineTab }
    })
    assert.equal(candidateDetailBack('interviews', true, '', 'job', null, false).name, 'interviews')
    assert.equal(candidateDetailBack('candidates', false, '', 'job', null, false).name, 'interviews')
    for (const tab of ['rejected', 'offerCancelled', 'notJoined', 'evaluations']) {
      const path = '/remotepeople/job/pipeline/job'
      const link = pipelineCandidateLink('remotepeople', 'job', 'candidate', path, tab, true)
      assert.deepEqual(link.params, { boardPath: 'remotepeople', jobId: 'job', candidateId: 'candidate' })
      assert.equal(link.name, 'candidatePipelineDetail')
      assert.deepEqual(link.state.returnToTab, { path, tab })
      assert.equal(link.state.candidatePipelineFromSidebar, true)
      assert.deepEqual(candidateDetailBack(undefined, true, 'remotepeople', 'job', link.state.returnToTab, true).state.atsSelectedTab,
        { path, tab })
    }
    const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
    const slots = [...template.matchAll(/<template #first_name="\{ row \}">([\s\S]*?)<\/template>/g)]
    assert.equal(slots.length, 3)
    for (const slot of slots) {
      const placeholder = createSSRApp({
        setup: () => ({ row: {}, displayName: () => '', candidateLink: () => { throw new Error('Placeholder has no candidate ID') } }),
        render: compile(`<div>${slot[1]}</div>`)
      })
      placeholder.component('RouterLink', defineComponent({
        setup() { throw new Error('A placeholder row must not create a link') }
      }))
      assert.equal(await renderToString(placeholder), '<div><!--v-if--></div>')
    }
    for (const [index, tab] of ['rejected', 'offerCancelled', 'notJoined', 'evaluations'].entries()) {
      let target
      const render = compile(`<div>${slots[index === 0 ? 0 : index === 3 ? 2 : 1][1]}</div>`)
      const row = { id: 'candidate', first_name: 'Ada', preferred_name: null, last_name: 'Lovelace' }
      const app = createSSRApp({
        setup: () => ({
          row, displayName: value => `${value.preferred_name || value.first_name} ${value.last_name}`,
          candidateLink: id => pipelineCandidateLink('remotepeople', 'job', id, '/remotepeople/job/pipeline/job', tab, true)
        }), render
      })
      app.component('RouterLink', defineComponent({
        props: ['to'],
        setup(props, { slots }) {
          target = props.to
          return () => h('a', slots.default?.())
        }
      }))
      const html = await renderToString(app)
      assert.match(html, /Ada Lovelace/)
      assert.equal(target.params.candidateId, 'candidate')
      assert.equal(target.params.jobId, 'job')
      assert.equal(target.state.returnToTab.tab, tab)
    }
  } finally {
    if (server) await server.close()
    rmSync(cacheDir, { recursive: true, force: true })
  }
})

test('evaluation interviewers show the first name and a tooltip for the rest', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.split('<template #interviewers="{ row }">')[1]
    .split('<template #status="{ row }">')[0].replace(/<\/template>\s*$/, '')
  const render = compile(`<div>${fragment}</div>`)
  for (const interviewers of [[], ['Alex'], ['Alex', 'Blair', 'Casey']]) {
    const app = createSSRApp({ setup: () => ({ row: { interviewers } }), render })
    app.component('ElTooltip', defineComponent({
      props: ['content'],
      setup: (props, { slots }) => () => h('span', { 'data-tooltip': props.content }, slots.default?.())
    }))
    const html = await renderToString(app)
    if (!interviewers.length) assert.match(html, />-</)
    if (interviewers.length === 1) {
      assert.match(html, /Alex/)
      assert.doesNotMatch(html, /\+1|data-tooltip/)
    }
    if (interviewers.length === 3) {
      assert.match(html, /Alex/)
      assert.match(html, /data-tooltip="Blair, Casey"/)
      assert.match(html, /\+2/)
    }
  }
})

test('evaluation round displays its name or a placeholder', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.match(/<template #round_name="\{ row \}">([\s\S]*?)<\/template>/)[1]
  const render = compile(`<div>${fragment}</div>`)
  for (const [roundName, expected] of [['Technical interview', 'Technical interview'], [null, '-']]) {
    const app = createSSRApp({ setup: () => ({ row: { round_name: roundName } }), render })
    assert.equal(await renderToString(app), `<div>${expected}</div>`)
  }
})

test('closed candidate tabs display their own counts and candidate links', async () => {
  const template = parse(readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')).descriptor.template.content
  const fragment = template.slice(template.indexOf('<el-tab-pane v-for="tab in closedTabs"'), template.indexOf('<el-tab-pane name="evaluations"'))
  const board = {
    offer_cancelled_candidates: [{ id: 'offer', first_name: 'Offer', last_name: 'Candidate' }],
    not_joined_candidates: []
  }
  const app = createSSRApp({
    setup: () => ({
      board, loadVersion: 1, emptyColumns: [],
      closedTabs: [
        { name: 'offerCancelled', label: 'Offer Cancelled', field: 'offer_cancelled_candidates' },
        { name: 'notJoined', label: 'Not Joined', field: 'not_joined_candidates' }
      ],
      loadClosedCandidates: field => async () => ({ result: board[field] }),
      displayName: row => `${row.first_name} ${row.last_name}`,
      candidateLink: id => `/candidate/${id}`,
      formatDate: date => date
    }),
    render: compile(`<div>${fragment}</div>`)
  })
  app.config.globalProperties.$t = (label, { count }) => `${label} (${count})`
  app.component('ElTabPane', defineComponent({
    props: ['label'],
    setup: (props, { slots }) => () => h('section', [h('h2', props.label), slots.default?.()])
  }))
  app.component('EspTable', defineComponent({
    props: ['requestApi'],
    async setup(props, { slots }) {
      const { result } = await props.requestApi()
      return () => h('div', result.map(row => slots.first_name?.({ row })))
    }
  }))
  app.component('RouterLink', defineComponent({
    props: ['to'],
    setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.())
  }))
  const html = await renderToString(app)
  assert.match(html, /Offer Cancelled \(1\)/)
  assert.match(html, /Not Joined \(0\)/)
  assert.match(html, /href="\/candidate\/offer"[^>]*>Offer Candidate</)
})
