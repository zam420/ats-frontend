import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { compile, computed, createSSRApp, defineComponent, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import ts from 'typescript'

test('dashboard template compiles and places new widgets after the detail grid', () => {
  const descriptor = parse(readFileSync('src/views/dashboard/index.vue', 'utf8')).descriptor
  const result = compileTemplate({ source: descriptor.template.content, filename: 'dashboard.vue', id: 'dashboard' })
  assert.deepEqual(result.errors, [])
  assert.match(descriptor.template.content, /<\/section>\s*<\/div>\s*<div class="evaluation-grid">/)
})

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
  const counts = { completed: 10, pending_schedules: 5, scheduled: 2, awaiting_feedback: 1, pending_hiring_decision: 0 }
  const mine = { completed: 1, pending_schedules: 2, scheduled: 3, awaiting_feedback: 4, pending_hiring_decision: 5 }
  bindings.data.value = { evaluations: counts, my_interviews: mine }
  assert.equal(bindings.validEvaluationCounts(counts), true)
  assert.equal(bindings.validEvaluationCounts({ ...counts, scheduled: -1 }), false)
  assert.equal(bindings.validEvaluationCounts(undefined), false)
  const evaluationFragment = descriptor.template.content.match(/<section class="widget evaluations-widget">[\s\S]*?<\/section>/)[0]
  const interviewsFragment = descriptor.template.content.match(/<section class="widget my-interviews-widget">[\s\S]*?<\/section>/)[0]
  for (const [fragment, items, expectedCounts] of [
    [evaluationFragment, bindings.evaluations, [10, 2, 5, 1, 0]],
    [interviewsFragment, bindings.myInterviews, [1, 3, 2, 4, 5]]
  ]) {
    const app = createSSRApp({
      setup: () => ({
        evaluations: items, myInterviews: items, evaluationBarWidth: bindings.evaluationBarWidth,
        evaluationTotal: bindings.evaluationTotal
      }),
      render: compile(fragment)
    })
    app.config.globalProperties.$t = key => key
    const html = await renderToString(app)
    assert.deepEqual([...html.matchAll(/<strong>(\d+)<\/strong>/g)].map(match => Number(match[1])), expectedCounts)
    assert.ok(html.indexOf('dashboardEvaluation.scheduled') < html.indexOf('dashboardEvaluation.pendingSchedules'))
    if (fragment === evaluationFragment) {
      assert.match(html, /<h2>candidatePipeline.evaluations \(18\)<\/h2>/)
      assert.match(html, /width:100%;background-color:var\(--el-color-primary\)/)
      assert.match(html, /width:20%;background-color:#f2c94c/)
      assert.match(html, /width:50%;background-color:#d95b66/)
      assert.match(html, /width:0%;background-color:#d95b66/)
    } else {
      assert.match(html, /style="color:var\(--el-color-primary\);"[^>]*>dashboardEvaluation.completed/)
      assert.match(html, /style="color:#f2c94c;"[^>]*>dashboardEvaluation.scheduled/)
      for (const label of ['pendingSchedules', 'awaitingFeedback', 'pendingHiringDecision']) {
        assert.match(html, new RegExp(`style="color:#d95b66;"[^>]*>dashboardEvaluation\\.${label}`))
      }
    }
  }
  const zero = { completed: 0, pending_schedules: 0, scheduled: 0, awaiting_feedback: 0, pending_hiring_decision: 0 }
  bindings.data.value = { evaluations: zero, my_interviews: zero }
  assert.equal(bindings.evaluationTotal.value, 0)
  const emptyApp = createSSRApp({ setup: () => ({ myInterviews: bindings.myInterviews }), render: compile(interviewsFragment) })
  emptyApp.config.globalProperties.$t = key => key
  const emptyHtml = await renderToString(emptyApp)
  assert.equal((emptyHtml.match(/<span(?: style="")?>dashboardEvaluation\./g) ?? []).length, 5)
  assert.doesNotMatch(emptyHtml, /style="color:/)
  bindings.data.value = { evaluations: zero, my_interviews: { ...zero, scheduled: 1 } }
  const mixedApp = createSSRApp({ setup: () => ({ myInterviews: bindings.myInterviews }), render: compile(interviewsFragment) })
  mixedApp.config.globalProperties.$t = key => key
  const mixedHtml = await renderToString(mixedApp)
  assert.match(mixedHtml, /style="color:#f2c94c;"[^>]*>dashboardEvaluation.scheduled/)
  assert.equal((mixedHtml.match(/<span(?: style="")?>dashboardEvaluation\./g) ?? []).length, 4)
  assert.match(descriptor.styles[0].content, /\.evaluation-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/)
})
