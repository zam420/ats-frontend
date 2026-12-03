// Lets browser tabs of the same site tell each other that the session has ended
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ats-auth') : null

export const broadcastLogout = (loginPath?: string) =>
  channel?.postMessage(loginPath ? { type: 'logout', loginPath } : 'logout')

// The callback runs in the other tabs only, never in the tab that sent the message
export const onLogoutBroadcast = (callback: (loginPath?: string) => void) => {
  channel?.addEventListener('message', e => {
    if (e.data === 'logout') callback()
    else if (e.data?.type === 'logout' && typeof e.data.loginPath === 'string' &&
      /^\/(?:[a-z0-9-]{3,50}\/)?login$/.test(e.data.loginPath)) callback(e.data.loginPath)
  })
}
