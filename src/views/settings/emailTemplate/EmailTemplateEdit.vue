<template>
  <EmailTemplateForm
    :title="$t('emailTemplate.editEmailTemplate')"
    :is-edit="true"
    :id="id"
    :read-only="route.name === 'ROUTER_SETTINGS_EMAIL_TEMPLATE_VIEW' || route.name === 'ROUTER_SETTINGS_EMAIL_TEMPLATE_DETAIL'"
  />
</template>
<script setup lang="ts">
import EmailTemplateForm from './components/EmailTemplateForm.vue'
import { ROUTER_SETTINGS_EMAIL_TEMPLATE } from '@/router/routerName'

const route = useRoute()
const router = useRouter()
const id = ref<string>()
onMounted(() => {
  const paramId = route.params?.id
  if (paramId) {
    id.value = paramId as string
  } else {
    router.replace({ path: `/${ROUTER_SETTINGS_EMAIL_TEMPLATE}` })
  }
})
</script>
