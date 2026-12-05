const pendingIcon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"

export const clearAuthTabBranding = () => {
  document.title = ''
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon) {
    icon.setAttribute('type', 'image/svg+xml')
    icon.setAttribute('href', pendingIcon)
  }
}

export const restoreDefaultFavicon = () => {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon) {
    icon.setAttribute('type', 'image/svg+xml')
    icon.setAttribute('href', '/rp-mark.svg')
  }
}

export const restorePendingFavicon = () => {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon?.getAttribute('href') === pendingIcon) restoreDefaultFavicon()
}
