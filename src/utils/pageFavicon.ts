import { restoreDefaultFavicon } from './authTabBranding'

type BrandingResponse = { success?: boolean; result?: { favicon_url: string | null } }

export function createPageFaviconManager(
  loadBranding: (path: string) => Promise<BrandingResponse>,
  resolveUrl: (url: string) => string
) {
  let version = 0
  let currentPath = ''
  let tenantAuth = false

  const update = async (path: unknown, isTenantAuth: boolean) => {
    const request = ++version
    const previousPath = currentPath
    currentPath = typeof path === 'string' ? path : ''
    tenantAuth = isTenantAuth
    if (tenantAuth) return
    if (!currentPath || currentPath !== previousPath) restoreDefaultFavicon()
    if (!currentPath) return
    try {
      const response = await loadBranding(currentPath)
      if (request !== version) return
      if (!response?.success || !response.result) throw new Error('Invalid tenant branding response')
      if (response.result.favicon_url) {
        const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
        if (icon) {
          icon.removeAttribute('type')
          icon.setAttribute('href', resolveUrl(response.result.favicon_url))
        }
      } else restoreDefaultFavicon()
    } catch (error) {
      if (request !== version) return
      console.error('Failed to load page favicon', error)
      restoreDefaultFavicon()
    }
  }

  return {
    update,
    refresh: () => update(currentPath, tenantAuth),
    dispose: () => { version++ }
  }
}
