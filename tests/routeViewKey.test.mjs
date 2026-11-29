import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { candidateDetailViewKey } from '../src/layout/components/Main/routeViewKey.ts'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/job/:jobId/candidate/:candidateId', component: {} }]
})

test('consuming a feedback request does not remount the candidate page', () => {
  const withRequest = router.resolve('/job/job1/candidate/candidate1?from=interviews&tab=evaluations&feedbackRound=round1')
  const withoutRequest = router.resolve('/job/job1/candidate/candidate1?from=interviews&tab=evaluations')
  assert.equal(candidateDetailViewKey(withRequest, router), candidateDetailViewKey(withoutRequest, router))
})

test('candidate, tab and hash changes still change the page key', () => {
  const key = path => candidateDetailViewKey(router.resolve(path), router)
  const base = key('/job/job1/candidate/candidate1?tab=evaluations')
  assert.notEqual(key('/job/job1/candidate/candidate2?tab=evaluations'), base)
  assert.notEqual(key('/job/job1/candidate/candidate1?tab=overview'), base)
  assert.notEqual(key('/job/job1/candidate/candidate1?tab=evaluations#section'), base)
})
