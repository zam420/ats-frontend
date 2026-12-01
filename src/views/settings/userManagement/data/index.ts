import { useLocale } from '@/hooks/useLocale'
import { TableColumnTypeEnum } from '@/enums/tableColumnTypeEnum'
import { TableColumnFixedEnum } from '@/enums/tableColumnFixedEnum'
import { UserRoleEnum } from '@/enums/userRoleEnum'
import { FormItemTypeEnum } from '@/enums/formItemTypeEnum'
import type User from '@/api/interface/user'
const { $t } = useLocale()

export const getUserStatusLabel = (user: Pick<User.ManagementUser, 'locked' | 'invitation_pending' | 'deactivated'>) => {
  if (user.locked) return 'userManagement.locked'
  if (user.invitation_pending) return 'userManagement.invitationPending'
  return user.deactivated ? 'projectStatusEnum.inactive' : 'projectStatusEnum.active'
}

export const rolesList: Form.FormSelect[] = [
  { value: UserRoleEnum.SA, label: 'System Admin' },
  { value: UserRoleEnum.HRA, label: 'HR Admin' },
  { value: UserRoleEnum.REC, label: 'Recruiter' },
  { value: UserRoleEnum.HM, label: 'Hiring Manager' },
  { value: UserRoleEnum.ITV, label: 'Interviewer' },
  { value: UserRoleEnum.CDT, label: 'Candidate' }
]

export const USERLIST_TABLE: Table.ColumnProps[] = [
  // 选择框单元格
  {
    columnType: TableColumnTypeEnum.OPERATION,
    label: $t('table.operate'),
    width: 84,
    fixed: TableColumnFixedEnum.LEFT
  },
  {
    prop: 'name',
    label: $t('userManagement.userName'),
    minWidth: 180,
    hideTooltip: true
  },
  {
    prop: 'email',
    label: $t('userManagement.userEmail'),
    minWidth: 220,
    hideTooltip: true
  },
  {
    prop: 'role',
    label: $t('userManagement.role'),
    width: 125,
    hideTooltip: true,
    type: FormItemTypeEnum.SELECT,
    options: rolesList
  },
  {
    prop: 'user_status',
    slotName: 'status',
    label: $t('userManagement.status'),
    width: 150,
    hideTooltip: true,
    type: FormItemTypeEnum.SELECT,
    options: [
      { value: 'active', label: $t('projectStatusEnum.active') },
      { value: 'inactive', label: $t('projectStatusEnum.inactive') },
      { value: 'invitation_pending', label: $t('userManagement.invitationPending') },
      { value: 'locked', label: $t('userManagement.locked') }
    ]
  },
  {
    prop: 'join_date',
    label: $t('userManagement.joinDate'),
    width: 170,
    hideTooltip: true,
    type: FormItemTypeEnum.DATE
  }
]
