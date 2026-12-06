import { shallowRef, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

export function usePersistentTab<T extends string>(
  defaultTab: T, availableTabs: () => readonly T[], ready?: Ref<boolean>, followRoute?: () => boolean
) {
  const route = useRoute()
  let path = route.path
  let fullPath = route.fullPath
  let position = window.history.state?.position
  const isCurrentEntry = () => window.history.state?.current === fullPath &&
    window.history.state?.position === position
  const restore = () => {
    const saved = isCurrentEntry() ? window.history.state?.atsSelectedTab : undefined
    return saved?.path === path ? availableTabs().find(tab => tab === saved.tab) ?? defaultTab : defaultTab
  }
  const activeTab = shallowRef<T>(!ready || ready.value ? restore() : defaultTab)
  watch(activeTab, value => {
    if (!isCurrentEntry()) return
    try {
      window.history.replaceState({
        ...window.history.state,
        atsSelectedTab: { path, tab: value }
      }, '')
    } catch (error) {
      console.warn('Unable to save the selected tab', error)
    }
  }, { flush: 'sync' })
  if (followRoute) watch(() => route.fullPath, () => {
    if (!followRoute()) return
    path = route.path
    fullPath = route.fullPath
    position = window.history.state?.position
    activeTab.value = !ready || ready.value ? restore() : defaultTab
  }, { flush: 'sync' })
  if (ready) watch(ready, value => { if (value) activeTab.value = restore() })
  watch(availableTabs, tabs => {
    if ((!ready || ready.value) && !tabs.some(tab => tab === activeTab.value)) activeTab.value = defaultTab
  })
  return activeTab
}
