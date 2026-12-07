import type JobPosition from '@/api/interface/jobPosition'
import { buildDepartmentTree, type DepartmentNode } from '@/views/settings/departments/tree'

export function buildJobDepartmentOptions(departments: JobPosition.JobFieldsData['departments']): Form.FormSelect[] {
  const tree = buildDepartmentTree('Departments', departments.map(department => ({
    id: department.id, name: department.name, parent_department_public_id: department.parent_id
  })))
  const toOption = (node: DepartmentNode): Form.FormSelect => ({
    label: node.name, value: node.id, children: node.children.map(toOption)
  })
  return tree.children.map(toOption)
}
