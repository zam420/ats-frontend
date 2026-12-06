import { UserPermissionEnum } from '@/enums/userPermission'
import { useLocale } from '@/hooks/useLocale'
import { ROUTER_SETTINGS_DEPARTMENTS } from '../../routerName'

const { $t } = useLocale()

const departmentsRouter: Menu.MenuOptions[] = [{
  path: `/${ROUTER_SETTINGS_DEPARTMENTS}`,
  name: ROUTER_SETTINGS_DEPARTMENTS,
  component: () => import('@/views/settings/departments/index.vue'),
  meta: {
    title: $t('departments.title'),
    index: 2,
    permissionCode: UserPermissionEnum.DPTM
  }
}]

export default departmentsRouter
