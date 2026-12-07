import { useLocale } from '@/hooks/useLocale'
import { UserPermissionEnum } from '@/enums/userPermission'
import { ROUTER_DASHBOARD } from '../routerName'

const { $t } = useLocale()

const dashboardRouter: Menu.MenuOptions[] = [{
  path: `/${ROUTER_DASHBOARD}`,
  name: ROUTER_DASHBOARD,
  component: () => import('@/views/dashboard/index.vue'),
  meta: {
    icon: 'dashboard',
    title: $t('dashboard.menu'),
    index: -3,
    permissionCode: UserPermissionEnum.DASH
  }
}]

export default dashboardRouter
