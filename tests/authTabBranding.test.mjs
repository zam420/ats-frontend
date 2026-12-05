import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { clearAuthTabBranding, restoreDefaultFavicon, restorePendingFavicon } from '../src/utils/authTabBranding.ts'

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const initialIcon = html.match(/<link rel="icon"[^>]*href="([^"]+)"/)[1]
const startupScript = html.match(/<script>([\s\S]*?)<\/script>/)[1]

const mockDocument = () => {
  const attributes = { href: initialIcon, type: 'image/svg+xml' }
  const icon = {
    getAttribute: name => attributes[name],
    setAttribute: (name, value) => { attributes[name] = value }
  }
  return { title: '', querySelector: () => icon, attributes }
}

test('direct brand authentication loads start with a blank title and icon', () => {
  assert.match(html, /<title>\s*<\/title>/)
  for (const page of ['login', 'register', 'forgot-password', 'activate', 'accept-invitation']) {
    const document = mockDocument()
    runInNewContext(startupScript, { document, location: { pathname: `/riot/${page}` } })
    assert.equal(document.title, '')
    assert.equal(document.attributes.href, initialIcon)
  }
  const document = mockDocument()
  runInNewContext(startupScript, { document, location: { pathname: '/login' } })
  assert.equal(document.title, 'RemotePeople ATS')
  assert.equal(document.attributes.href, '/rp-mark.svg')
})

test('pending branding clears the tab and default favicon is restored when needed', () => {
  const previous = globalThis.document
  const document = mockDocument()
  globalThis.document = document
  try {
    document.title = 'Previous page'
    document.attributes.href = '/previous.png'
    clearAuthTabBranding()
    assert.equal(document.title, '')
    assert.equal(document.attributes.href, initialIcon)
    restorePendingFavicon()
    assert.equal(document.attributes.href, '/rp-mark.svg')
    document.attributes.href = '/brand.png'
    restorePendingFavicon()
    assert.equal(document.attributes.href, '/brand.png')
    restoreDefaultFavicon()
    assert.equal(document.attributes.href, '/rp-mark.svg')
  } finally {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  }
})
