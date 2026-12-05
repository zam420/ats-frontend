<template>
  <EmailTemplateForm
    :title="$t(isTemplate ? 'emailTemplate.createSystemTemplate' : 'emailTemplate.createEmailTemplate')"
    :is-edit="false"
    :is-template="isTemplate"
  />
</template>
<script setup lang="ts">
import EmailTemplateForm from './components/EmailTemplateForm.vue'

const route = useRoute()
const isTemplate = route.query.template === '1'
</script>
