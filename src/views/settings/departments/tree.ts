import type { Department } from '@/api/modules/department'

export interface DepartmentNode {
  id: string
  name: string
  description?: string | null
  children: DepartmentNode[]
}

type DepartmentTreeItem = Pick<Department, 'id' | 'name' | 'parent_department_public_id'> &
  Partial<Pick<Department, 'description'>>

export function buildDepartmentTree(brandName: string, departments: DepartmentTreeItem[]): DepartmentNode {
  if (!brandName.trim()) throw new Error('Brand name is missing')
  const root: DepartmentNode = { id: '', name: brandName, children: [] }
  const nodes = new Map<string, DepartmentNode>()

  for (const department of departments) {
    if (!department || typeof department.id !== 'string' || !department.id.trim() ||
        typeof department.name !== 'string' || !department.name.trim() ||
        (department.parent_department_public_id != null && typeof department.parent_department_public_id !== 'string') ||
        nodes.has(department.id)) {
      throw new Error('Invalid department data')
    }
    nodes.set(department.id, { id: department.id, name: department.name, description: department.description ?? null, children: [] })
  }

  for (const department of departments) {
    const node = nodes.get(department.id)!
    const parentId = department.parent_department_public_id
    const parent = parentId == null ? root : nodes.get(parentId)
    if (!parent) throw new Error(`Missing parent for department ${department.id}`)
    parent.children.push(node)
  }

  const visited = new Set<string>()
  const pending = [...root.children]
  while (pending.length) {
    const node = pending.pop()!
    if (visited.has(node.id)) throw new Error('Circular department hierarchy')
    visited.add(node.id)
    pending.push(...node.children)
  }
  if (visited.size !== nodes.size) throw new Error('Circular department hierarchy')
  return root
}

export function findDepartmentNode(root: DepartmentNode, id: string): { node: DepartmentNode; parent: DepartmentNode | null } | null {
  const pending: Array<{ node: DepartmentNode; parent: DepartmentNode | null }> = [{ node: root, parent: null }]
  while (pending.length) {
    const item = pending.pop()!
    if (item.node.id === id) return item
    for (const child of item.node.children) pending.push({ node: child, parent: item.node })
  }
  return null
}
