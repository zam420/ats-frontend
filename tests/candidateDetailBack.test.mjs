import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { join, resolve } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { compile, createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { parse } from '@vue/compiler-sfc'
import { createServer } from 'vite'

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
