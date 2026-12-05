import { ref, watch, type Ref } from 'vue'
import { useRoute } from 'vue-router'

export function usePersistentTab(defaultTab: string, availableTabs: () => readonly string[], ready?: Ref<boolean>) {
  const route = useRoute()
  const path = route.path
  const fullPath = route.fullPath
  const position = window.history.state?.position
  const isCurrentEntry = () => window.history.state?.current === fullPath &&
    window.history.state?.position === position
  const restore = () => {
    const saved = isCurrentEntry() ? window.history.state?.atsSelectedTab : undefined
    return saved?.path === path && typeof saved.tab === 'string' && availableTabs().includes(saved.tab)
      ? saved.tab : defaultTab
  }
  const activeTab = ref(!ready || ready.value ? restore() : defaultTab)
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
  if (ready) watch(ready, value => { if (value) activeTab.value = restore() })
  watch(availableTabs, tabs => {
    if ((!ready || ready.value) && !tabs.includes(activeTab.value)) activeTab.value = defaultTab
  })
  return activeTab
}
