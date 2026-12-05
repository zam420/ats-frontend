import { strict as assert } from 'node:assert'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  server: { middlewareMode: true },
  appType: 'custom'
})
after(() => server.close())
const { canEditEmailTemplate, canSaveAsEmailTemplate } = await server.ssrLoadModule('/src/views/settings/emailTemplate/access.ts')

test('only an editor who owns a tenant template or is a tenant admin can edit it', () => {
  const template = { id: 'a', owner_id: 'owner', email_template_type: 'REJECTION' }
  assert.equal(canEditEmailTemplate(template, 'owner', ['ete']), true)
  assert.equal(canEditEmailTemplate(template, 'other', ['ete']), false)
  assert.equal(canEditEmailTemplate(template, 'other', ['ete', 'eta']), true)
  assert.equal(canEditEmailTemplate(template, 'owner', []), false)
  assert.equal(canEditEmailTemplate(template, undefined, ['ete']), false)
})

test('system templates require system admin and restricted types also require tenant admin', () => {
  const template = { id: 'b', is_system_template: true, email_template_type: 'REJECTION' }
  assert.equal(canEditEmailTemplate(template, 'user', ['ete', 'eta']), false)
  assert.equal(canEditEmailTemplate(template, 'user', ['etsa']), true)
  template.email_template_type = 'USER_INVITATION'
  assert.equal(canEditEmailTemplate(template, 'user', ['etsa']), false)
  assert.equal(canEditEmailTemplate(template, 'user', ['etsa', 'eta']), true)
})

test('saving a system template as a copy requires system admin', () => {
  assert.equal(canSaveAsEmailTemplate(true, []), false)
  assert.equal(canSaveAsEmailTemplate(true, ['eta']), false)
  assert.equal(canSaveAsEmailTemplate(true, ['etsa']), true)
  assert.equal(canSaveAsEmailTemplate(false, []), true)
})
