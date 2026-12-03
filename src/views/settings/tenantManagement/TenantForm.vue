<template>
  <EspMain :title="$t(isEdit ? 'tenantManagement.edit' : 'tenantManagement.create')">
    <template #right>
      <el-button :disabled="saving" @click="goBack">{{ $t('button.cancel') }}</el-button>
      <el-button class="btn-primary-gradient" :loading="saving" :disabled="!ready || validatingImage" @click="save">
        {{ $t('button.save') }}
      </el-button>
    </template>
    <el-tabs v-model="activeTab" class="tenant-tabs">
      <el-tab-pane :label="$t('tenantManagement.profile')" name="profile">
        <el-form ref="formRef" :model="form" :disabled="!ready || saving" label-position="top"
          require-asterisk-position="right" class="tenant-form" @submit.prevent="save">
          <el-form-item :label="$t('tenantManagement.organizationName')" prop="name"
            :rules="[{ required: true, whitespace: true, message: $t('form.required'), trigger: 'blur' }]">
            <el-input v-model="form.name" maxlength="100" />
          </el-form-item>
          <el-form-item :label="$t('tenantManagement.description')">
            <el-input v-model="form.description" type="textarea" maxlength="300" rows="8" show-word-limit />
          </el-form-item>
        </el-form>
      </el-tab-pane>
      <el-tab-pane :label="$t('tenantManagement.logosAndBanner')" name="images">
        <el-form ref="boardFormRef" :model="form" :disabled="!ready || saving" label-position="top"
          require-asterisk-position="right" class="tenant-form" @submit.prevent="save">
          <el-form-item :label="$t('tenantManagement.jobBoardPath')" prop="job_board_path"
            :rules="[
              { required: true, message: $t('form.required'), trigger: 'blur' },
              { pattern: /^[a-z0-9-]{3,50}$/, message: $t('tenantManagement.invalidJobBoardPath'), trigger: 'blur' },
              { pattern: reservedPathPattern, message: $t('tenantManagement.reservedJobBoardPath'), trigger: 'blur' }
            ]">
            <el-input v-model="form.job_board_path" maxlength="50">
              <template #prepend>{{ jobBoardHost }}</template>
              <template #append>/jobs</template>
            </el-input>
          </el-form-item>
        </el-form>
        <div v-for="image in imageFields" :key="image.key" class="image-field">
          <label>{{ $t(image.label) }} <span class="image-description">{{ $t(image.description) }}</span></label>
          <img v-if="images[image.key].newUrl || images[image.key].originalUrl"
            class="image-preview" :class="{ 'header-preview': image.key === 'headerLogo', 'job-preview': image.key === 'logo' }"
            :src="images[image.key].newUrl || images[image.key].originalUrl" :alt="$t(image.label)" />
          <el-upload :auto-upload="false" :show-file-list="false" accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
            :disabled="!ready || saving" :on-change="(file: UploadFile) => selectImage(image.key, file)">
            <el-button :disabled="!ready || saving">{{ $t('tenantManagement.uploadImage') }}</el-button>
            <template #tip><div class="el-upload__tip">{{ $t(image.hint) }}</div></template>
          </el-upload>
          <div v-if="images[image.key].file" class="image-file">
            {{ images[image.key].file?.name }}
            <button type="button" class="remove-image" :disabled="saving" :aria-label="$t('button.delete') + ' ' + $t(image.label)"
              @click="removeImage(image.key)"><el-icon><Close /></el-icon></button>
          </div>
        </div>
      </el-tab-pane>
      <el-tab-pane :label="$t('tenantManagement.emailSetup')" name="email" />
    </el-tabs>
  </EspMain>
</template>

<script setup lang="ts">
import type { FormInstance, UploadFile } from 'element-plus'
import { Close } from '@element-plus/icons-vue'
import { getTenant, getTenantImage, saveTenant, type TenantRequest } from '@/api/modules/tenant'
import { ROUTER_SETTINGS_TENANT_MANAGEMENT } from '@/router/routerName'
import { useLocale } from '@/hooks/useLocale'

const { $t } = useLocale()
const route = useRoute()
const router = useRouter()
const id = typeof route.params.id === 'string' ? route.params.id : ''
const isEdit = Boolean(id)
const activeTab = ref('profile')
const ready = ref(!isEdit)
const formRef = ref<FormInstance>()
const boardFormRef = ref<FormInstance>()
const saving = ref(false)
const form = reactive<TenantRequest>({ name: '', description: '', job_board_path: '' })
const jobBoardHost = `${window.location.host}/`
const reservedPathPattern = /^(?!(?:account|activate|accept-invitation|api|applications|assets|cvmanagement|demo|demo1|demo2|forgot-password|interviews|job|jobs|layout|login|register|settings|talentpool|403|404|500)$).*$/
type ImageKey = 'headerLogo' | 'logo' | 'banner'
const imageFields: { key: ImageKey; label: string; description: string; hint: string; endpoint: 'logo' | 'header-logo' | 'banner'; minWidth: number; maxWidth: number; minHeight: number; maxHeight: number; maxBytes: number; square: boolean }[] = [
  { key: 'headerLogo', label: 'tenantManagement.headerLogo', description: 'tenantManagement.headerLogoDescription', hint: 'tenantManagement.headerLogoHint', endpoint: 'header-logo', minWidth: 60, maxWidth: 150, minHeight: 20, maxHeight: 45, maxBytes: 500 * 1024, square: false },
  { key: 'logo', label: 'tenantManagement.jobPostingLogo', description: 'tenantManagement.jobPostingLogoDescription', hint: 'tenantManagement.jobPostingLogoHint', endpoint: 'logo', minWidth: 64, maxWidth: 200, minHeight: 64, maxHeight: 200, maxBytes: 500 * 1024, square: true },
  { key: 'banner', label: 'tenantManagement.banner', description: 'tenantManagement.bannerDescription', hint: 'tenantManagement.bannerHint', endpoint: 'banner', minWidth: 1400, maxWidth: 1500, minHeight: 300, maxHeight: 500, maxBytes: 1536 * 1024, square: false }
]
interface ImageState { file: File | null; originalUrl: string; newUrl: string; version: number; validating: boolean }
const newImageState = (): ImageState => ({ file: null, originalUrl: '', newUrl: '', version: 0, validating: false })
const images = reactive<Record<ImageKey, ImageState>>({ headerLogo: newImageState(), logo: newImageState(), banner: newImageState() })
const validatingImage = computed(() => imageFields.some(image => images[image.key].validating))
let disposed = false

const goBack = () => router.push(`/${ROUTER_SETTINGS_TENANT_MANAGEMENT}`)

onMounted(async () => {
  if (!isEdit) return
  try {
    const res = await getTenant(id)
    if (!res?.success || !res.result) throw new Error('Invalid tenant response')
    if (disposed) return
    Object.assign(form, { id: res.result.id, name: res.result.name, description: res.result.description ?? '', job_board_path: res.result.job_board_path ?? '' })
    ready.value = true
    const present: Record<ImageKey, boolean> = {
      logo: res.result.has_logo, headerLogo: res.result.has_header_logo, banner: res.result.has_banner
    }
    await Promise.all(imageFields.filter(image => present[image.key]).map(async image => {
      try {
        const file = await getTenantImage(id, image.endpoint)
        if (!(file instanceof Blob) || !file.type.startsWith('image/')) throw new Error('Invalid logo response')
        if (!disposed) images[image.key].originalUrl = URL.createObjectURL(file)
      } catch (error) {
        if (!disposed) {
          console.error('Failed to load tenant image', image.key, error)
          ElMessage.error($t('tenantManagement.logoLoadError'))
        }
      }
    }))
  } catch (error) {
    if (!disposed) {
      console.error('Failed to load tenant', error)
      ElMessage.error($t('tenantManagement.loadError'))
    }
  }
})

const svgDimensions = async (file: File, rules: typeof imageFields[number]): Promise<[number, number]> => {
  const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml')
  const root = doc.documentElement
  if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg' || doc.querySelector('parsererror')) throw new Error('Invalid SVG')
  const width = root.getAttribute('width')
  const height = root.getAttribute('height')
  if (width !== null && height !== null) {
    const length = /^(?:\d+(?:\.\d+)?|\.\d+)(?:px)?$/
    if (!length.test(width) || !length.test(height)) throw new Error('Invalid SVG dimensions')
    return [parseFloat(width), parseFloat(height)]
  }
  if (width !== null || height !== null) throw new Error('Missing SVG dimension')
  const viewBox = (root.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/)
  if (viewBox.length !== 4) throw new Error('Missing SVG dimensions')
  if (![Number(viewBox[0]), Number(viewBox[1])].every(Number.isFinite)) throw new Error('Invalid SVG viewBox')
  let widthValue = Number(viewBox[2])
  let heightValue = Number(viewBox[3])
  if (Number.isFinite(widthValue) && Number.isFinite(heightValue) && widthValue > 0 && heightValue > 0) {
    if (rules.key === 'headerLogo') {
      const scale = Math.min(rules.maxWidth / widthValue, rules.maxHeight / heightValue)
      widthValue = Math.min(rules.maxWidth, widthValue * scale)
      heightValue = Math.min(rules.maxHeight, heightValue * scale)
    } else if (rules.key === 'logo') {
      widthValue = rules.maxWidth
      heightValue = rules.maxHeight
    }
  }
  return [widthValue, heightValue]
}
const rasterDimensions = (file: File): Promise<[number, number]> => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.onload = () => { URL.revokeObjectURL(url); resolve([image.naturalWidth, image.naturalHeight]) }
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Invalid image')) }
  image.src = url
})
const selectImage = async (key: ImageKey, upload: UploadFile) => {
  const file = upload.raw
  if (!file) {
    ElMessage.error($t('tenantManagement.invalidImage'))
    return
  }
  const state = images[key]
  const rules = imageFields.find(image => image.key === key)!
  const version = ++state.version
  state.validating = true
  try {
    const extension = file.name.toLowerCase().split('.').pop()
    if (!['jpg', 'jpeg', 'png', 'svg'].includes(extension ?? '') || !file.size || file.size > rules.maxBytes) throw new Error('Invalid image')
    const [width, height] = extension === 'svg' ? await svgDimensions(file, rules) : await rasterDimensions(file)
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < rules.minWidth || width > rules.maxWidth
      || height < rules.minHeight || height > rules.maxHeight || (rules.square && width !== height)) throw new Error('Invalid dimensions')
    if (version !== state.version) return
    if (state.newUrl) URL.revokeObjectURL(state.newUrl)
    state.file = file
    state.newUrl = URL.createObjectURL(file)
  } catch {
    if (version === state.version) ElMessage.error($t('tenantManagement.invalidImage'))
  } finally {
    if (version === state.version) state.validating = false
  }
}
const removeImage = (key: ImageKey) => {
  const state = images[key]
  state.version++
  state.validating = false
  state.file = null
  if (state.newUrl) URL.revokeObjectURL(state.newUrl)
  state.newUrl = ''
}
const save = async () => {
  if (!ready.value || saving.value || validatingImage.value) return
  if (!(await formRef.value?.validate().catch(() => false))) {
    activeTab.value = 'profile'
    return
  }
  if (!(await boardFormRef.value?.validate().catch(() => false))) {
    activeTab.value = 'images'
    return
  }
  saving.value = true
  try {
    const res = await saveTenant({ ...form, name: form.name.trim() }, {
      logo: images.logo.file, headerLogo: images.headerLogo.file, banner: images.banner.file
    })
    if (!res?.success) throw new Error('Tenant save failed')
    ElMessage.success($t('tenantManagement.saved'))
    await goBack()
  } catch (error) {
    console.error('Failed to save tenant', error)
    ElMessage.error($t('tenantManagement.saveError'))
  } finally {
    saving.value = false
  }
}

onBeforeUnmount(() => {
  disposed = true
  for (const image of imageFields) {
    const state = images[image.key]
    state.version++
    if (state.newUrl) URL.revokeObjectURL(state.newUrl)
    if (state.originalUrl) URL.revokeObjectURL(state.originalUrl)
  }
})
</script>

<style lang="less" scoped>
.tenant-form { max-width: 520px; }
.image-field { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-bottom: 24px; }
.image-description { color: var(--el-text-color-secondary); font-size: 12px; }
.image-preview { max-width: min(100%, 500px); max-height: 140px; object-fit: contain; }
.header-preview { max-width: min(100%, 150px); max-height: 45px; }
.job-preview { width: 200px; height: auto; aspect-ratio: 1; max-width: 100%; max-height: 200px; }
.image-file { display: flex; align-items: center; gap: 8px; }
.remove-image { border: 0; background: none; cursor: pointer; color: var(--el-text-color-secondary); }
.tenant-tabs {
  padding: .8em 0 0;
  --el-tabs-header-height: 32px;
  :deep(.el-tabs__nav-wrap::after), :deep(.el-tabs__active-bar) { display: none; }
  :deep(.el-tabs__item) {
    padding: 0 1em !important;
    margin-right: .5em;
    color: var(--color-gray2);
    font-family: var(--font-family-bold);
    line-height: 1;
    &:hover { color: var(--el-color-primary); }
    &.is-active {
      background-color: var(--el-color-primary);
      color: var(--el-color-white);
      border-radius: var(--el-border-radius-round);
    }
  }
}
</style>
