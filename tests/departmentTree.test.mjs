import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { join, resolve } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'

test('builds a hierarchy regardless of response order and rejects invalid relationships', async () => {
  const cacheDir = mkdtempSync(join(tmpdir(), 'ats-department-tree-'))
  let server
  try {
    server = await createServer({
      configFile: false, logLevel: 'error', cacheDir,
      optimizeDeps: { noDiscovery: true },
      plugins: [vue(), AutoImport({ imports: ['vue'], dts: false })],
      resolve: { alias: { '@': resolve('src') } },
      server: { middlewareMode: true }
    })
    const { buildDepartmentTree, findDepartmentNode } = await server.ssrLoadModule('/src/views/settings/departments/tree.ts')
    const node = (id, name, parent = null) => ({ id, name, parent_department_public_id: parent })
    const tree = buildDepartmentTree('Acme', [
      node('team', 'Team', 'dept'), node('dept', 'Department'), node('other', 'Other')
    ])
    assert.deepEqual(tree, {
      id: '', name: 'Acme', children: [
        { id: 'dept', name: 'Department', description: null, children: [{ id: 'team', name: 'Team', description: null, children: [] }] },
        { id: 'other', name: 'Other', description: null, children: [] }
      ]
    })
    assert.deepEqual(buildDepartmentTree('Acme', []), { id: '', name: 'Acme', children: [] })
    assert.throws(() => buildDepartmentTree('Acme', [node('a', 'A', 'missing')]), /Missing parent/)
    assert.throws(() => buildDepartmentTree('Acme', [node('a', 'A', 'b'), node('b', 'B', 'a')]), /Circular/)
    assert.throws(() => buildDepartmentTree('Acme', [node('a', 'A'), node('a', 'Duplicate')]), /Invalid/)
    assert.equal(findDepartmentNode(tree, 'team').parent.id, 'dept')
    assert.equal(findDepartmentNode(tree, 'dept').parent.name, 'Acme')
    assert.equal(findDepartmentNode(tree, 'missing'), null)
    const { buildJobDepartmentOptions } = await server.ssrLoadModule('/src/views/jobPosition/jobDepartmentOptions.ts')
    assert.deepEqual(buildJobDepartmentOptions([
      { id: 'team', name: 'Team', parent: 'Department', parent_id: 'dept' },
      { id: 'dept', name: 'Department', parent: null, parent_id: null }
    ]), [{ label: 'Department', value: 'dept', children: [{ label: 'Team', value: 'team', children: [] }] }])
    assert.throws(() => buildJobDepartmentOptions([
      { id: 'team', name: 'Team', parent: 'Missing', parent_id: 'missing' }
    ]), /Missing parent/)
    const { default: TreeNode } = await server.ssrLoadModule('/src/views/settings/departments/DepartmentTreeNode.vue')
    const renderNode = async (canCreate, canEdit) => {
      const app = createSSRApp({ render: () => h(TreeNode, { node: tree.children[0], focused: false, canCreate, canEdit }) })
      app.config.globalProperties.$t = (key, args) => args ? `${key} ${args.count}` : key
      app.component('ElTooltip', { inheritAttrs: false, setup: (_, { slots }) => () => slots.default?.() })
      app.component('ElIcon', { setup: (_, { slots }) => () => slots.default?.() })
      return renderToString(app)
    }
    const html = await renderNode(true, true)
    assert.match(html, /Department/)
    assert.match(html, /departments\.childCount 1/)
    for (const action of ['viewChildren', 'add', 'edit', 'delete']) assert.match(html, new RegExp(`departments\\.${action}`))
    const readonly = await renderNode(false, false)
    assert.match(readonly, /departments\.viewChildren/)
    for (const action of ['add', 'edit', 'delete']) assert.doesNotMatch(readonly, new RegExp(`departments\\.${action}`))
  } finally {
    if (server) await server.close()
    rmSync(cacheDir, { recursive: true, force: true })
  }
})
