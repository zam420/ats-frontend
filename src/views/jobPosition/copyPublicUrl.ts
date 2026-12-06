const legacyCopy = (text: string) => {
  const input = document.createElement('textarea')
  input.value = text
  input.style.position = 'fixed'
  input.style.opacity = '0'
  document.body.appendChild(input)
  input.select()
  try {
    return document.execCommand('copy')
  } finally {
    document.body.removeChild(input)
  }
}

export const isOpenStatus = (status: unknown, openValue: number) => status === 'OPEN' || status === openValue

export const copyJobPublicUrl = async (publicPath: string | null | undefined): Promise<boolean> => {
  if (!publicPath || !publicPath.startsWith('/')) return false
  const url = `${window.location.origin}${publicPath}`
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return true
    }
  } catch (error) {
    console.error('Clipboard API failed, falling back', error)
  }
  return legacyCopy(url)
}
