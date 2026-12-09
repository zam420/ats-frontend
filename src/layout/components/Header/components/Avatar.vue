<template>
  <ElPopover
      popper-class="message-popper"
      placement="bottom-start"
      trigger="hover"
    >
    <template #reference>
      <div class="avatar">
        <img src="@/assets/imgs/user2.png" alt="avatar" />
      </div>
    </template>
    <div class="user-name">{{ globalStore.userInfo?.name }}</div>
    <hr class="menu-divider" />
    <RouterLink class="menu-link" :to="{ name: 'staff-account-profile', params: { boardPath: route.params.boardPath } }">{{ $t('tenantManagement.profile') }}</RouterLink>
    <RouterLink class="menu-link" :to="{ name: 'staff-account-password', params: { boardPath: route.params.boardPath } }">{{ $t('header.changePassword') }}</RouterLink>
    <div @click="logout" class="sign">{{ $t('header.signOut') }}</div>
  </ElPopover>
</template>
<script setup lang="ts" name="Avatar">
import { useGlobalStore } from '@/store/modules/global'
import { useLocale } from '@/hooks/useLocale'
import mittBus from '@/utils/mittBus'
import { OPEN_DIALOG } from '@/config'

const { $t } = useLocale()
const globalStore = useGlobalStore()
const route = useRoute()

const logout = () => {
  mittBus.emit(OPEN_DIALOG, {
    title: $t('message.logoutTitle'),
    content: $t('message.logoutMsg'),
    type: 'warning',
    size: 'small',
    center: 'center',
    confirm: globalStore.logOut
  })
}
</script>
<style scoped lang="less">
.avatar {
  cursor: pointer;
  display: flex;
  align-items: center;
  .text {
    color: var(--color-gray1);
    white-space: nowrap;
    margin-left: 0.8rem;
  }
  img {
    width: 2.2rem;
  }
}
.sign,
.menu-link {
  display: block;
  padding: 5px 0;
  line-height: 22px;
  cursor: pointer;
}
.menu-link {
  color: inherit;
  text-decoration: none;
}
.menu-link:hover {
  color: var(--el-color-primary);
}
.user-name {
  font-weight: 600;
  cursor: default;
}
.menu-divider {
  margin: 8px -12px;
  border: 0;
  border-top: 1px solid var(--el-border-color);
}
</style>
