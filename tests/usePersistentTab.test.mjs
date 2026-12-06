import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createApp, effectScope, nextTick, reactive, ref } from 'vue'
import { routeLocationKey } from 'vue-router'
import { usePersistentTab } from '../src/hooks/usePersistentTab.ts'

const history = {
  state: null,
  replaceState(state) { this.state = state }
}
globalThis.window = { history }

function entry(path, position, tab) {
  return { current: path, position, back: '/previous', ...(tab ? { atsSelectedTab: { path, tab } } : {}) }
}

function mountTab(path, defaultTab, availableTabs, ready, followRoute) {
  const app = createApp({})
  const route = reactive({ path, fullPath: path, name: 'pipeline' })
  app.provide(routeLocationKey, route)
  const scope = effectScope()
  const tab = scope.run(() => app.runWithContext(() => usePersistentTab(defaultTab, availableTabs, ready, followRoute && (() => followRoute(route)))))
  return { tab, route, stop: () => scope.stop() }
}

test('refresh and Back restore the entry, while a new visit starts at the default', () => {
  const path = '/settings/evaluationplans'
  const tabs = () => ['owned', 'shared', 'templates']
  history.state = entry(path, 1)
  const first = mountTab(path, 'owned', tabs)
  first.tab.value = 'shared'
  const savedEntry = history.state
  assert.equal(savedEntry.back, '/previous')
  first.stop()
  const refreshed = mountTab(path, 'owned', tabs)
  assert.equal(refreshed.tab.value, 'shared')
  refreshed.stop()
  history.state = entry('/settings/emailtemplates', 2)
  history.state = entry(path, 3)
  const newVisit = mountTab(path, 'owned', tabs)
  assert.equal(newVisit.tab.value, 'owned')
  newVisit.stop()
  history.state = savedEntry
  const back = mountTab(path, 'owned', tabs)
  assert.equal(back.tab.value, 'shared')
  back.stop()
})

test('falls back for unavailable tabs and ignores tabs from another page', () => {
  const path = '/settings/recruitmentpipelines'
  history.state = entry(path, 1, 'owned')
  const restored = mountTab(path, 'shared', () => ['shared', 'templates'])
  assert.equal(restored.tab.value, 'shared')
  restored.stop()
  history.state = { ...entry(path, 2), atsSelectedTab: { path: '/other', tab: 'templates' } }
  const replaced = mountTab(path, 'shared', () => ['shared', 'templates'])
  assert.equal(replaced.tab.value, 'shared')
  replaced.stop()
})

test('waits for tenant data before restoring an advanced tab and handles a tier downgrade', async () => {
  const path = '/settings/brand'
  history.state = entry(path, 1, 'advanced')
  const ready = ref(false)
  const tier = ref('CORE')
  const tabs = () => ['profile', ...(tier.value === 'CORE' ? [] : ['advanced']), 'email']
  const restored = mountTab(path, 'profile', tabs, ready)
  assert.equal(restored.tab.value, 'profile')
  tier.value = 'PLUS'
  await nextTick()
  ready.value = true
  await nextTick()
  assert.equal(restored.tab.value, 'advanced')
  tier.value = 'CORE'
  await nextTick()
  assert.equal(restored.tab.value, 'profile')
  restored.stop()

  history.state = entry(path, 2, 'advanced')
  const core = mountTab(path, 'profile', tabs, ref(true))
  assert.equal(core.tab.value, 'profile')
  core.stop()
})

test('an old component cannot overwrite the next navigation entry', () => {
  const path = '/settings/brand'
  history.state = entry(path, 1)
  const old = mountTab(path, 'profile', () => ['profile', 'email'])
  history.state = entry('/settings/emailtemplates', 2)
  old.tab.value = 'email'
  assert.equal(history.state.atsSelectedTab, undefined)
  old.stop()
})

test('a reused pipeline restores each job history entry without modifying other routes', () => {
  const firstPath = '/acme/job/pipeline/1'
  const secondPath = '/acme/job/pipeline/2'
  const tabs = () => ['pipeline', 'rejected', 'notJoined']
  history.state = entry(firstPath, 1)
  const page = mountTab(firstPath, 'pipeline', tabs, undefined, route => route.name === 'pipeline')
  page.tab.value = 'rejected'
  const firstEntry = history.state
  history.state = entry(secondPath, 2)
  page.route.path = secondPath
  page.route.fullPath = secondPath
  assert.equal(page.tab.value, 'pipeline')
  page.tab.value = 'notJoined'
  const secondEntry = history.state
  history.state = firstEntry
  page.route.path = firstPath
  page.route.fullPath = firstPath
  assert.equal(page.tab.value, 'rejected')
  history.state = secondEntry
  page.route.path = secondPath
  page.route.fullPath = secondPath
  assert.equal(page.tab.value, 'notJoined')
  history.state = entry('/acme/interviews', 3)
  page.route.name = 'interviews'
  page.route.path = '/acme/interviews'
  page.route.fullPath = '/acme/interviews'
  page.tab.value = 'rejected'
  assert.equal(history.state.atsSelectedTab, undefined)
  page.stop()
})
