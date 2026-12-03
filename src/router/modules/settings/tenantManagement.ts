import { UserPermissionEnum } from '@/enums/userPermission'
import { ROUTER_SETTINGS_TENANT_MANAGEMENT, ROUTER_SETTINGS_TENANT_CREATE, ROUTER_SETTINGS_TENANT_EDIT, ROUTER_SETTINGS_BRAND } from '../../routerName'
import { useLocale } from '@/hooks/useLocale'

const { $t } = useLocale()

const tenantManagementRouter: Menu.MenuOptions[] = [
  {
    path: `/${ROUTER_SETTINGS_BRAND}`,
    name: 'ROUTER_SETTINGS_BRAND',
    component: () => import('@/views/settings/tenantManagement/TenantForm.vue'),
    meta: {
      title: $t('menu.brandSetup'),
      index: 4,
      permissionCode: UserPermissionEnum.CLNCURE
    }
  },
  {
    path: `/${ROUTER_SETTINGS_TENANT_MANAGEMENT}`,
    name: 'ROUTER_SETTINGS_TENANT_MANAGEMENT',
    component: () => import('@/views/settings/tenantManagement/index.vue'),
    meta: {
      title: $t('menu.tenantManagement'),
      index: 4,
      permissionCode: UserPermissionEnum.CLNM
    }
  },
  {
    path: `/${ROUTER_SETTINGS_TENANT_CREATE}`,
    name: 'ROUTER_SETTINGS_TENANT_CREATE',
    component: () => import('@/views/settings/tenantManagement/TenantForm.vue'),
    meta: {
      title: $t('tenantManagement.create'),
      isHide: true,
      activeMenu: `/${ROUTER_SETTINGS_TENANT_MANAGEMENT}`,
      permissionCode: UserPermissionEnum.CLNC
    }
  },
  {
    path: `/${ROUTER_SETTINGS_TENANT_EDIT}/:id`,
    name: 'ROUTER_SETTINGS_TENANT_EDIT',
    component: () => import('@/views/settings/tenantManagement/TenantForm.vue'),
    meta: {
      title: $t('tenantManagement.edit'),
      isHide: true,
      activeMenu: `/${ROUTER_SETTINGS_TENANT_MANAGEMENT}`,
      permissionCode: UserPermissionEnum.CLNE
    }
  }
]

export default tenantManagementRouter
