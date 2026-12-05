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

function mountTab(path, defaultTab, availableTabs, ready) {
  const app = createApp({})
  app.provide(routeLocationKey, reactive({ path, fullPath: path }))
  const scope = effectScope()
  const tab = scope.run(() => app.runWithContext(() => usePersistentTab(defaultTab, availableTabs, ready)))
  return { tab, stop: () => scope.stop() }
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
