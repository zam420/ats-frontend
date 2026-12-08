<template>
  <EspMain :title="$t(isEdit ? 'tenantManagement.edit' : 'tenantManagement.create')">
    <template #right>
      <el-button v-if="!isBrand || editingBrand" :disabled="saving || testingSmtp" @click="isBrand ? cancelBrandEdit() : goBack()">{{ $t('button.cancel') }}</el-button>
      <el-button v-if="isBrand && !editingBrand" class="btn-primary-gradient" :disabled="!ready || !filtersReady" @click="editingBrand = true">
        {{ $t('opt.edit') }}
      </el-button>
      <el-button v-else class="btn-primary-gradient" :loading="saving" :disabled="!ready || !filtersReady || validatingImage || testingSmtp" @click="save">
        {{ $t('button.save') }}
      </el-button>
    </template>
    <el-tabs v-model="activeTab" class="tenant-tabs">
      <el-tab-pane :label="$t('tenantManagement.profile')" name="profile">
        <section :class="{ 'board-section': isEdit }">
          <el-form ref="formRef" :model="form" :disabled="controlsDisabled" label-position="top"
            require-asterisk-position="right" class="tenant-form" @submit.prevent="save">
            <el-form-item :label="$t('tenantManagement.organizationName')" prop="name"
              :rules="[{ required: true, whitespace: true, message: $t('form.required'), trigger: 'blur' }]">
              <el-input v-model="form.name" maxlength="100" />
            </el-form-item>
            <el-form-item :label="$t('tenantManagement.description')">
              <el-input v-model="form.description" type="textarea" maxlength="300" rows="8" show-word-limit />
            </el-form-item>
            <el-form-item :label="isBrand ? `${$t('tenantManagement.subscriptionTier')}: ${tierLabel(form.subscription_tier)}` : $t('tenantManagement.subscriptionTier')">
              <el-select v-if="!isBrand" v-model="form.subscription_tier" class="subscription-tier">
                <el-option v-for="tier in tiers" :key="tier.code" :label="tier.name" :value="tier.code" />
              </el-select>
            </el-form-item>
          </el-form>
        </section>
      </el-tab-pane>
      <el-tab-pane :label="$t('tenantManagement.logosAndBanner')" name="images">
        <section class="board-section">
          <TenantImageField v-for="image in imageFields.filter(item => item.key === 'logo')" :key="image.key"
            :kind="image.key" :label="image.label" :description="image.description" :hint="image.hint"
            :url="images[image.key].newUrl || images[image.key].originalUrl" :file="images[image.key].file"
            :disabled="controlsDisabled" :on-change="file => selectImage(image.key, file)" @remove="removeImage(image.key)" />
          <el-form ref="brandUrlFormRef" :model="form" :disabled="controlsDisabled" label-position="top"
            require-asterisk-position="right" class="tenant-form" @submit.prevent="save">
            <el-form-item :label="$t('tenantManagement.brandUrl')" prop="job_board_path"
              :rules="[
                { required: boardEnabled, message: $t('form.required'), trigger: 'blur' },
                { pattern: /^[a-z0-9-]{3,50}$/, message: $t('tenantManagement.invalidJobBoardPath'), trigger: 'blur' },
                { pattern: reservedPathPattern, message: $t('tenantManagement.reservedJobBoardPath'), trigger: 'blur' }
              ]">
              <el-input v-model="form.job_board_path" maxlength="50">
                <template #prepend>{{ jobBoardHost }}</template>
              </el-input>
            </el-form-item>
          </el-form>
        </section>
        <section class="board-section">
          <div class="board-heading">
            <el-checkbox v-model="boardEnabled" :disabled="controlsDisabled">{{ $t('tenantManagement.enableJobBoard') }}</el-checkbox>
            <el-button class="btn-light" :disabled="!boardComplete || controlsDisabled || validatingImage" @click="openBoardPreview">{{ $t('tenantManagement.previewBoard') }}</el-button>
          </div>
          <el-form :model="form" :disabled="!boardEnabled || controlsDisabled" label-position="top"
            require-asterisk-position="right" class="tenant-form" @submit.prevent="save">
            <el-form-item :label="$t('tenantManagement.jobBoardPath')" :required="boardEnabled">
              <el-input :model-value="form.job_board_path" disabled>
                <template #prepend>{{ jobBoardHost }}</template>
                <template #append>/jobs</template>
              </el-input>
            </el-form-item>
          </el-form>
          <TenantImageField v-for="image in imageFields.filter(item => item.key === 'headerLogo' || item.key === 'banner')" :key="image.key"
            :kind="image.key" :label="image.label" :description="image.description" :hint="image.hint"
            :url="images[image.key].newUrl || images[image.key].originalUrl" :file="images[image.key].file"
            :required="boardEnabled" :disabled="!boardEnabled || controlsDisabled"
            :on-change="file => selectImage(image.key, file)" @remove="removeImage(image.key)" />
        </section>
      </el-tab-pane>
      <el-tab-pane v-if="form.subscription_tier !== 'CORE'" :label="$t('tenantManagement.advancedJobBoardSetup')" name="advanced">
        <section class="board-section">
          <div class="board-heading">
            <el-checkbox v-model="customizeSidebar" :disabled="controlsDisabled" @change="onCustomizeSidebarChange">{{ $t('tenantManagement.customizeSidebar') }}</el-checkbox>
          </div>
          <TenantImageField v-for="image in imageFields.filter(item => item.key === 'favicon' || item.key === 'menubarLogo')"
            :key="image.key" :kind="image.key" :label="image.label" :description="image.description" :hint="image.hint"
            :url="images[image.key].removed ? '' : images[image.key].newUrl || images[image.key].originalUrl || (image.key === 'menubarLogo' && autoMenubarFile ? images.headerLogo.newUrl || images.headerLogo.originalUrl : '')"
            :file="images[image.key].file || (image.key === 'menubarLogo' ? autoMenubarFile : null)"
            :has-original="images[image.key].hasOriginal && !images[image.key].removed" clearable
            :required="customizeSidebar" :disabled="!customizeSidebar || controlsDisabled"
            :on-change="file => selectImage(image.key, file)" @remove="removeImage(image.key)" />
        </section>
        <section class="board-section">
          <TenantImageField v-for="image in imageFields.filter(item => item.key === 'loginSidebar')"
            :key="image.key" :kind="image.key" :label="image.label" :description="image.description" :hint="image.hint"
            :url="images[image.key].removed ? '' : images[image.key].newUrl || images[image.key].originalUrl" :file="images[image.key].file"
            :has-original="images[image.key].hasOriginal && !images[image.key].removed" clearable
            :disabled="controlsDisabled" :on-change="file => selectImage(image.key, file)" @remove="removeImage(image.key)" />
        </section>
      </el-tab-pane>
      <el-tab-pane :label="$t('tenantManagement.emailSetup')" name="email">
        <section v-if="isEdit" class="board-section email-banners">
          <div v-for="banner in emailBannerFields" :key="banner.key" class="email-banner-column">
            <div class="board-heading">
              <el-checkbox v-model="emailBannerEnabled[banner.key]" :disabled="controlsDisabled">{{ $t(banner.enableLabel) }}</el-checkbox>
            </div>
            <TenantImageField :kind="banner.key" :label="banner.label" hint="tenantManagement.emailBannerHint"
              :url="images[banner.key].removed ? '' : images[banner.key].newUrl || images[banner.key].originalUrl"
              :file="images[banner.key].file" :has-original="images[banner.key].hasOriginal && !images[banner.key].removed"
              clearable :disabled="!emailBannerEnabled[banner.key] || controlsDisabled"
              :on-change="file => selectImage(banner.key, file)" @remove="removeImage(banner.key)" />
          </div>
        </section>
        <section class="board-section">
          <p>{{ $t('tenantManagement.smtpSaveOnly') }}</p>
          <div>
            <el-button :icon="Plus" :disabled="controlsDisabled || !filtersReady || testingSmtp || smtpAccounts.length >= 5" @click="openSmtpDialog()">
              {{ $t('tenantManagement.smtpAdd') }}
            </el-button>
            <div v-for="(account, index) in smtpAccounts" :key="account.id || index" class="smtp-account">
              <span>{{ account.username }}</span>
              <el-button :disabled="controlsDisabled || testingSmtp" @click="openSmtpDialog(index)">{{ $t('tenantManagement.smtpEdit') }}</el-button>
              <el-button :disabled="controlsDisabled || testingSmtp || validatingImage" @click="openSmtpNotice('test', index)">{{ $t('tenantManagement.smtpTest') }}</el-button>
              <el-button :disabled="controlsDisabled || testingSmtp" @click="openSmtpNotice('remove', index)">{{ $t('tenantManagement.smtpRemove') }}</el-button>
            </div>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>
    <el-dialog v-model="smtpDialogVisible" :title="$t(smtpEditingIndex === null ? 'tenantManagement.smtpAdd' : 'tenantManagement.smtpEdit')"
      width="min(480px, 95vw)" align-center destroy-on-close>
        <el-form ref="smtpFormRef" :model="smtp" label-position="top"
          require-asterisk-position="right" class="tenant-form smtp-form" @submit.prevent="saveSmtpDraft">
          <el-form-item :label="$t('tenantManagement.smtpHost')" prop="host" :rules="smtpRequired">
            <el-input v-model="smtp.host" maxlength="255" />
          </el-form-item>
          <el-form-item :label="$t('tenantManagement.smtpPort')" prop="port" :rules="smtpPortRules">
            <el-input-number v-model="smtp.port" class="smtp-port" :min="1" :max="65535" :precision="0" :controls="false" />
          </el-form-item>
          <el-form-item :label="$t('tenantManagement.smtpSecurity')" prop="security" :rules="smtpRequired">
            <el-select v-model="smtp.security" class="smtp-security"><el-option v-for="item in smtpSecurityTypes" :key="item.code" :label="item.name" :value="item.code" /></el-select>
          </el-form-item>
          <el-form-item :label="$t('tenantManagement.smtpUsername')" prop="username" :rules="smtpEmailRules">
            <el-input v-model="smtp.username" maxlength="255" autocomplete="off" />
          </el-form-item>
          <el-form-item :label="$t('tenantManagement.smtpPassword')" prop="password" :rules="smtpPasswordRules">
            <el-input v-model="smtp.password" type="password" show-password maxlength="256" autocomplete="new-password" />
            <span v-if="hasSmtpPassword" class="smtp-hint">{{ $t('tenantManagement.smtpPasswordUnchanged') }}</span>
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="smtpDialogVisible = false">{{ $t('button.cancel') }}</el-button>
          <el-button type="primary" @click="saveSmtpDraft">{{ $t('button.confirm') }}</el-button>
        </template>
    </el-dialog>
    <el-dialog v-model="smtpNotice.visible" :title="smtpNotice.title" width="min(480px, 95vw)" align-center destroy-on-close>
      <p class="smtp-notice">{{ smtpNotice.message }}</p>
      <template #footer>
        <el-button v-if="smtpNotice.kind !== 'result'" @click="smtpNotice.visible = false">{{ $t('button.cancel') }}</el-button>
        <el-button type="primary" @click="confirmSmtpNotice">{{ $t('button.confirm') }}</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="previewVisible" :title="$t('tenantManagement.previewBoard')" width="min(1200px, 95vw)" align-center destroy-on-close>
      <p class="preview-note">{{ $t('tenantManagement.previewDraftNote') }}</p>
      <div class="preview-window" inert>
        <CandidateLayout :board-path="form.job_board_path" :name="form.name" :hide-footer="form.subscription_tier !== 'CORE'" :logo-url="images.headerLogo.newUrl || images.headerLogo.originalUrl"
          :banner-url="images.banner.newUrl || images.banner.originalUrl">
          <template #search><JobHeaderSearch :model-value="previewSearch" :fields="previewFields" /></template>
          <main class="preview-board-content">
            <el-alert v-if="previewError" :title="$t('jobPosition.jobsLoadError')" type="error" :closable="false" />
            <section v-else class="preview-jobs" v-loading="previewLoading">
              <el-empty v-if="!previewLoading && !previewJobs.length" :description="$t('jobPosition.noJobs')" />
              <template v-if="previewFields"><JobCard v-for="job in previewJobs" :key="job.id" :job="job" :fields="previewFields" /></template>
            </section>
          </main>
        </CandidateLayout>
      </div>
    </el-dialog>
  </EspMain>
</template>

<script setup lang="ts">
import type { FormInstance, UploadFile } from 'element-plus'
import { getTenant, getTenantImage, getCurrentBrand, getCurrentBrandImage, getTenantFilters, saveTenant, testTenantSmtp, type Tenant, type TenantRequest, type TenantSmtpSettings, type TenantFilters, type SubscriptionTier } from '@/api/modules/tenant'
import { getPublicBoardFilters, getPublicBoardJobs, type CandidateJobSummary } from '@/api/modules/jobs'
import type JobPosition from '@/api/interface/jobPosition'
import CandidateLayout from '@/layout/CandidateLayout.vue'
import JobHeaderSearch from '@/views/jobs/JobHeaderSearch.vue'
import JobCard from '@/views/jobs/JobCard.vue'
import { emptyJobSearch } from '@/views/jobs/jobSearch'
import TenantImageField from './TenantImageField.vue'
import { ROUTER_SETTINGS_TENANT_MANAGEMENT } from '@/router/routerName'
import { useLocale } from '@/hooks/useLocale'
import { usePersistentTab } from '@/hooks/usePersistentTab'
import mittBus from '@/utils/mittBus'
import { Plus } from '@element-plus/icons-vue'
import { useGlobalStore } from '@/store/modules/global'

const { $t } = useLocale()
const route = useRoute()
const router = useRouter()
const globalStore = useGlobalStore()
const isBrand = route.name === 'ROUTER_SETTINGS_BRAND'
const id = typeof route.params.id === 'string' ? route.params.id : ''
const isEdit = isBrand || Boolean(id)
const ready = ref(!isEdit)
const formRef = ref<FormInstance>()
const brandUrlFormRef = ref<FormInstance>()
const smtpFormRef = ref<FormInstance>()
const saving = ref(false)
const editingBrand = ref(false)
const controlsDisabled = computed(() => !ready.value || saving.value || (isBrand && !editingBrand.value))
const form = reactive<TenantRequest & { job_board_path: string; subscription_tier: SubscriptionTier }>({ name: '', description: '', job_board_path: '', subscription_tier: 'CORE' })
const activeTab = usePersistentTab('profile', () => [
  'profile', 'images', ...(form.subscription_tier !== 'CORE' ? ['advanced'] : []), 'email'
], ready)
const filters = ref<TenantFilters>()
const filtersReady = computed(() => !!filters.value)
const tiers = computed(() => filters.value?.subscription_tiers ?? [])
const smtpSecurityTypes = computed(() => filters.value?.smtp_security_types ?? [])
const tierLabel = (tier: SubscriptionTier) => tiers.value.find(item => item.code === tier)?.name ?? ''
watch(() => form.subscription_tier, tier => { if (tier === 'CORE' && activeTab.value === 'advanced') activeTab.value = 'profile' })
const boardEnabled = ref(false)
const customizeSidebar = ref(false)
const emailBannerEnabled = reactive({ emailHeaderBanner: false, emailFooterBanner: false })
const emailBannerFields = [
  { key: 'emailHeaderBanner', label: 'tenantManagement.emailHeaderBanner', enableLabel: 'tenantManagement.enableEmailHeaderBanner' },
  { key: 'emailFooterBanner', label: 'tenantManagement.emailFooterBanner', enableLabel: 'tenantManagement.enableEmailFooterBanner' }
] as const
const savedBoardPath = ref('')
type SmtpDraft = TenantSmtpSettings & { hasPassword: boolean }
const smtpAccounts = ref<SmtpDraft[]>([])
const originalSmtpAccounts = new Map<string, Omit<TenantSmtpSettings, 'password'>>()
const smtpDialogVisible = ref(false)
const smtpEditingIndex = ref<number | null>(null)
const testingSmtp = ref(false)
const smtp = reactive<TenantSmtpSettings>({ host: '', port: null, username: '', security: 'STARTTLS', password: '' })
const hasSmtpPassword = computed(() => {
  const account = smtpEditingIndex.value === null ? undefined : smtpAccounts.value[smtpEditingIndex.value]
  const original = account?.id ? originalSmtpAccounts.get(account.id) : undefined
  return !!account?.hasPassword && !!original && original.host === smtp.host.trim()
    && original.port === smtp.port && original.username.toLowerCase() === smtp.username.trim().toLowerCase()
    && original.security === smtp.security
})
const smtpRequired = [{ required: true, whitespace: true, message: $t('form.required'), trigger: 'blur' }]
const smtpPortRules = [{ required: true, type: 'number' as const, min: 1, max: 65535, message: $t('tenantManagement.smtpInvalidPort'), trigger: 'change' }]
const smtpPasswordRules = computed(() => [{ required: !hasSmtpPassword.value, message: $t('form.required'), trigger: 'blur' }])
const smtpEmailRules = [...smtpRequired, { type: 'email' as const, message: $t('auth.emailInvalid'), trigger: 'blur' }]
const previewVisible = ref(false)
const previewLoading = ref(false)
const previewError = ref(false)
const previewSearch = reactive(emptyJobSearch())
const previewFields = ref<JobPosition.JobSearchFields>()
const previewJobs = ref<CandidateJobSummary[]>([])
const jobBoardHost = `${window.location.host}/`
const reservedPathPattern = /^(?!(?:account|activate|accept-invitation|api|applications|assets|cvmanagement|demo|demo1|demo2|forgot-password|interviews|job|jobs|layout|login|register|settings|talentpool|403|404|500)$).*$/
type ImageKey = 'headerLogo' | 'logo' | 'banner' | 'favicon' | 'menubarLogo' | 'loginSidebar' | 'emailHeaderBanner' | 'emailFooterBanner'
const imageFields: { key: ImageKey; label: string; description?: string; hint: string; endpoint: 'logo' | 'header-logo' | 'banner' | 'favicon' | 'menubar-logo' | 'login-sidebar' | 'email-header-banner' | 'email-footer-banner'; minWidth: number; maxWidth: number; minHeight: number; maxHeight: number; maxBytes: number; square: boolean }[] = [
  { key: 'headerLogo', label: 'tenantManagement.headerLogo', description: 'tenantManagement.headerLogoDescription', hint: 'tenantManagement.headerLogoHint', endpoint: 'header-logo', minWidth: 60, maxWidth: 150, minHeight: 20, maxHeight: 45, maxBytes: 500 * 1024, square: false },
  { key: 'logo', label: 'tenantManagement.jobPostingLogo', description: 'tenantManagement.jobPostingLogoDescription', hint: 'tenantManagement.jobPostingLogoHint', endpoint: 'logo', minWidth: 64, maxWidth: 200, minHeight: 64, maxHeight: 200, maxBytes: 500 * 1024, square: true },
  { key: 'banner', label: 'tenantManagement.banner', description: 'tenantManagement.bannerDescription', hint: 'tenantManagement.bannerHint', endpoint: 'banner', minWidth: 1400, maxWidth: 1500, minHeight: 300, maxHeight: 500, maxBytes: 2 * 1024 * 1024, square: false },
  { key: 'emailHeaderBanner', label: 'tenantManagement.emailHeaderBanner', hint: 'tenantManagement.emailBannerHint', endpoint: 'email-header-banner', minWidth: 150, maxWidth: 600, minHeight: 50, maxHeight: 250, maxBytes: 500 * 1024, square: false },
  { key: 'emailFooterBanner', label: 'tenantManagement.emailFooterBanner', hint: 'tenantManagement.emailBannerHint', endpoint: 'email-footer-banner', minWidth: 150, maxWidth: 600, minHeight: 50, maxHeight: 250, maxBytes: 500 * 1024, square: false },
  { key: 'favicon', label: 'tenantManagement.favicon', description: 'tenantManagement.faviconDescription', hint: 'tenantManagement.faviconHint', endpoint: 'favicon', minWidth: 1, maxWidth: 100, minHeight: 1, maxHeight: 100, maxBytes: 256 * 1024, square: true },
  { key: 'menubarLogo', label: 'tenantManagement.menubarLogo', description: 'tenantManagement.menubarLogoDescription', hint: 'tenantManagement.headerLogoHint', endpoint: 'menubar-logo', minWidth: 60, maxWidth: 150, minHeight: 20, maxHeight: 45, maxBytes: 500 * 1024, square: false },
  { key: 'loginSidebar', label: 'tenantManagement.loginSidebar', description: 'tenantManagement.loginSidebarDescription', hint: 'tenantManagement.loginSidebarHint', endpoint: 'login-sidebar', minWidth: 700, maxWidth: 800, minHeight: 800, maxHeight: 900, maxBytes: 2 * 1024 * 1024, square: false }
]
interface ImageState { file: File | null; originalUrl: string; newUrl: string; version: number; validating: boolean; removed: boolean; hasOriginal: boolean }
const newImageState = (): ImageState => ({ file: null, originalUrl: '', newUrl: '', version: 0, validating: false, removed: false, hasOriginal: false })
const images = reactive<Record<ImageKey, ImageState>>({ headerLogo: newImageState(), logo: newImageState(), banner: newImageState(), favicon: newImageState(), menubarLogo: newImageState(), loginSidebar: newImageState(), emailHeaderBanner: newImageState(), emailFooterBanner: newImageState() })
const originalHeaderFile = ref<File | null>(null)
const autoMenubarFile = computed(() => customizeSidebar.value && !images.menubarLogo.hasOriginal && !images.menubarLogo.file && !images.menubarLogo.removed
  ? images.headerLogo.file || originalHeaderFile.value : null)
const onCustomizeSidebarChange = (enabled: string | number | boolean) => {
  const menubar = images.menubarLogo
  const header = images.headerLogo.file || originalHeaderFile.value
  if (enabled === true && !menubar.file && (!menubar.hasOriginal || menubar.removed) && header) {
    if (menubar.newUrl) URL.revokeObjectURL(menubar.newUrl)
    menubar.file = header
    menubar.newUrl = URL.createObjectURL(header)
    menubar.removed = false
  }
}
const validatingImage = computed(() => imageFields.some(image => images[image.key].validating))
const boardComplete = computed(() => boardEnabled.value && /^[a-z0-9-]{3,50}$/.test(form.job_board_path)
  && reservedPathPattern.test(form.job_board_path)
  && !!(images.headerLogo.newUrl || images.headerLogo.originalUrl) && !!(images.banner.newUrl || images.banner.originalUrl))
let disposed = false
let loadedBrand: Tenant | undefined
let brandEditVersion = 0

const goBack = () => isBrand ? loadTenant() : router.push(`/${ROUTER_SETTINGS_TENANT_MANAGEMENT}`)

const applyTenant = (tenant: Tenant) => {
  Object.assign(form, { id: tenant.id, name: tenant.name, description: tenant.description ?? '', job_board_path: tenant.job_board_path ?? '', subscription_tier: tenant.subscription_tier })
  savedBoardPath.value = tenant.job_board_enabled ? tenant.job_board_path ?? '' : ''
  boardEnabled.value = tenant.job_board_enabled
  customizeSidebar.value = tenant.customize_sidebar
  emailBannerEnabled.emailHeaderBanner = tenant.email_header_banner_enabled
  emailBannerEnabled.emailFooterBanner = tenant.email_footer_banner_enabled
  smtpAccounts.value = tenant.smtp_accounts.map(account => ({ ...account, password: '', hasPassword: account.has_password }))
  originalSmtpAccounts.clear()
  for (const account of tenant.smtp_accounts) originalSmtpAccounts.set(account.id, account)
  formRef.value?.clearValidate()
  brandUrlFormRef.value?.clearValidate()
}

const cancelBrandEdit = () => {
  if (!loadedBrand) return
  brandEditVersion++
  for (const image of imageFields) {
    const state = images[image.key]
    state.version++
    state.validating = false
    state.file = null
    state.removed = false
    if (state.newUrl) URL.revokeObjectURL(state.newUrl)
    state.newUrl = ''
  }
  applyTenant(loadedBrand)
  editingBrand.value = false
}

const loadTenant = async () => {
  if (!isEdit) return
  ready.value = false
  try {
    const res = await (isBrand ? getCurrentBrand() : getTenant(id))
    if (!res?.success || !res.result) throw new Error('Invalid tenant response')
    if (disposed) return
    originalHeaderFile.value = null
    for (const image of imageFields) {
      const state = images[image.key]
      state.version++
      if (state.newUrl) URL.revokeObjectURL(state.newUrl)
      if (state.originalUrl) URL.revokeObjectURL(state.originalUrl)
      Object.assign(state, newImageState(), { version: state.version })
    }
    applyTenant(res.result)
    if (isBrand) loadedBrand = res.result
    const present: Record<ImageKey, boolean> = {
      logo: res.result.has_logo, headerLogo: res.result.has_header_logo, banner: res.result.has_banner,
      favicon: res.result.has_favicon, menubarLogo: res.result.has_menubar_logo, loginSidebar: res.result.has_login_sidebar,
      emailHeaderBanner: res.result.has_email_header_banner, emailFooterBanner: res.result.has_email_footer_banner
    }
    for (const image of imageFields) images[image.key].hasOriginal = present[image.key]
    await Promise.all(imageFields.filter(image => present[image.key]).map(async image => {
      try {
        const file = await (isBrand ? getCurrentBrandImage(image.endpoint) : getTenantImage(id, image.endpoint))
        if (!(file instanceof Blob) || !file.type.startsWith('image/')) throw new Error('Invalid logo response')
        if (!disposed) {
          images[image.key].originalUrl = URL.createObjectURL(file)
          if (image.key === 'headerLogo') {
            const extension = file.type === 'image/svg+xml' ? 'svg' : file.type === 'image/png' ? 'png' : 'jpg'
            originalHeaderFile.value = new File([file], `header.${extension}`, { type: file.type })
          }
        }
      } catch (error) {
        if (!disposed) {
          console.error('Failed to load tenant image', image.key, error)
          ElMessage.error($t('tenantManagement.logoLoadError'))
        }
      }
    }))
    if (!disposed) ready.value = true
  } catch (error) {
    if (!disposed) {
      console.error('Failed to load tenant', error)
      ElMessage.error($t('tenantManagement.loadError'))
    }
  }
}
const loadFilters = async () => {
  try {
    const response = await getTenantFilters()
    if (!response?.success || !response.result || !Array.isArray(response.result.subscription_tiers)
        || !Array.isArray(response.result.smtp_security_types) || !response.result.subscription_tiers.length
        || !response.result.smtp_security_types.length) throw new Error('Invalid tenant filters')
    if (!disposed) filters.value = response.result
  } catch (error) {
    if (!disposed) {
      console.error('Failed to load tenant filters', error)
      ElMessage.error($t('tenantManagement.loadError'))
    }
  }
}
onMounted(() => { void loadTenant(); void loadFilters() })

const openSmtpDialog = (index?: number) => {
  smtpEditingIndex.value = index ?? null
  const account = index === undefined ? undefined : smtpAccounts.value[index]
  Object.assign(smtp, account
    ? { id: account.id, host: account.host, port: account.port, username: account.username, security: account.security, password: account.password }
    : { id: undefined, host: '', port: null, username: '', security: 'STARTTLS', password: '' })
  smtpDialogVisible.value = true
}

const saveSmtpDraft = async () => {
  if (!(await smtpFormRef.value?.validate().catch(() => false))) return
  const username = smtp.username.trim()
  if (smtpAccounts.value.some((account, index) => index !== smtpEditingIndex.value && account.username.toLowerCase() === username.toLowerCase())) {
    ElMessage.error($t('tenantManagement.smtpDuplicate'))
    return
  }
  const draft: SmtpDraft = { ...smtp, host: smtp.host.trim(), username,
    hasPassword: smtpEditingIndex.value !== null && smtpAccounts.value[smtpEditingIndex.value].hasPassword }
  if (smtpEditingIndex.value === null) smtpAccounts.value.push(draft)
  else smtpAccounts.value[smtpEditingIndex.value] = draft
  smtpDialogVisible.value = false
}

const smtpPayload = (account: SmtpDraft): TenantSmtpSettings => ({
  id: account.id, host: account.host, port: account.port, username: account.username,
  security: account.security, password: account.password
})

const smtpNotice = reactive({ visible: false, kind: 'result' as 'test' | 'remove' | 'result', title: '', message: '', index: 0 })
const showSmtpNotice = (kind: 'test' | 'remove' | 'result', title: string, message: string, index = 0) => {
  Object.assign(smtpNotice, { visible: true, kind, title, message, index })
}
const openSmtpNotice = (kind: 'test' | 'remove', index: number) => {
  const username = smtpAccounts.value[index].username
  if (kind === 'test') {
    showSmtpNotice(kind, $t('tenantManagement.smtpTest'), $t('tenantManagement.smtpTestConfirm', { email: globalStore.email }), index)
  } else {
    showSmtpNotice(kind, $t('tenantManagement.smtpRemove'), $t('tenantManagement.smtpRemoveConfirm', { email: username }), index)
  }
}
const confirmSmtpNotice = () => {
  smtpNotice.visible = false
  if (smtpNotice.kind === 'remove') smtpAccounts.value.splice(smtpNotice.index, 1)
  else if (smtpNotice.kind === 'test') void testSmtp(smtpNotice.index)
}

const testSmtp = async (index: number) => {
  const account = smtpPayload(smtpAccounts.value[index])
  testingSmtp.value = true
  let message: string
  let sent = false
  try {
    const response = await testTenantSmtp(account, id || undefined, isBrand, isEdit ? {
      emailHeaderBannerEnabled: emailBannerEnabled.emailHeaderBanner,
      emailFooterBannerEnabled: emailBannerEnabled.emailFooterBanner,
      removeEmailHeaderBanner: images.emailHeaderBanner.removed,
      removeEmailFooterBanner: images.emailFooterBanner.removed,
      emailHeaderBanner: images.emailHeaderBanner.file,
      emailFooterBanner: images.emailFooterBanner.file
    } : undefined)
    if (!response?.success || !response.result) throw new Error('Invalid SMTP test response')
    sent = response.result.sent
    const reasons: Record<string, string> = {
      authentication: 'tenantManagement.smtpTestAuthFailure',
      host: 'tenantManagement.smtpTestHostFailure',
      timeout: 'tenantManagement.smtpTestTimeout',
      tls: 'tenantManagement.smtpTestTlsFailure',
      connection: 'tenantManagement.smtpTestConnectionFailure',
      rejected: 'tenantManagement.smtpTestRejected'
    }
    message = sent ? $t('tenantManagement.smtpTestSuccess')
      : $t(reasons[response.result.reason ?? ''] || 'tenantManagement.smtpTestDeliveryFailure')
  } catch {
    console.error('SMTP test request failed')
    message = $t('tenantManagement.smtpTestRequestFailure')
  } finally {
    testingSmtp.value = false
  }
  showSmtpNotice('result', $t('tenantManagement.smtpTest'), message)
}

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
    if (rules.key === 'headerLogo' || rules.key === 'menubarLogo') {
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
    state.removed = false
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
  if (key === 'favicon' || key === 'menubarLogo' || key === 'loginSidebar' || key === 'emailHeaderBanner' || key === 'emailFooterBanner') state.removed = true
  if (state.newUrl) URL.revokeObjectURL(state.newUrl)
  state.newUrl = ''
}
const openBoardPreview = async () => {
  if (!boardComplete.value) return
  previewVisible.value = true
  previewJobs.value = []
  previewFields.value = undefined
  previewError.value = false
  if (!savedBoardPath.value) return
  previewLoading.value = true
  try {
    const [fields, jobs] = await Promise.all([getPublicBoardFilters(savedBoardPath.value), getPublicBoardJobs(savedBoardPath.value, { pageNum: 1, pageSize: 20 })])
    if (!fields?.success || !fields.result || !jobs?.success || !jobs.result || !Array.isArray(jobs.result.data_list)) throw new Error('Invalid preview response')
    previewFields.value = fields.result
    previewJobs.value = jobs.result.data_list
  } catch (error) {
    console.error('Failed to load job board preview', error)
    previewError.value = true
  } finally {
    previewLoading.value = false
  }
}
const save = async () => {
  if (!ready.value || saving.value || validatingImage.value || (isBrand && !editingBrand.value)) return
  const editVersion = brandEditVersion
  const profileValid = await formRef.value?.validate().catch(() => false)
  if (isBrand && editVersion !== brandEditVersion) return
  if (!profileValid) {
    activeTab.value = 'profile'
    return
  }
  const brandUrlValid = await brandUrlFormRef.value?.validate().catch(() => false)
  if (isBrand && editVersion !== brandEditVersion) return
  if (!brandUrlValid) {
    activeTab.value = 'images'
    return
  }
  if (boardEnabled.value && !boardComplete.value) {
    activeTab.value = 'images'
    ElMessage.error($t('tenantManagement.boardImagesRequired'))
    return
  }
  if (form.subscription_tier !== 'CORE' && customizeSidebar.value && (images.favicon.removed || (!images.favicon.file && !images.favicon.hasOriginal))) {
    activeTab.value = 'advanced'
    ElMessage.error($t('tenantManagement.faviconRequired'))
    return
  }
  if (form.subscription_tier !== 'CORE' && customizeSidebar.value && (images.menubarLogo.removed || (!images.menubarLogo.file && !images.menubarLogo.hasOriginal && !autoMenubarFile.value))) {
    activeTab.value = 'advanced'
    ElMessage.error($t('tenantManagement.menubarLogoRequired'))
    return
  }
  saving.value = true
  try {
    const res = await saveTenant({ ...form, name: form.name.trim(), job_board_path: form.job_board_path || null, job_board_enabled: boardEnabled.value,
      customize_sidebar: form.subscription_tier !== 'CORE' && customizeSidebar.value,
      remove_favicon: customizeSidebar.value && images.favicon.removed,
      remove_menubar_logo: customizeSidebar.value && images.menubarLogo.removed, remove_login_sidebar: images.loginSidebar.removed,
      ...(isEdit ? {
        email_header_banner_enabled: emailBannerEnabled.emailHeaderBanner, email_footer_banner_enabled: emailBannerEnabled.emailFooterBanner,
        remove_email_header_banner: images.emailHeaderBanner.removed, remove_email_footer_banner: images.emailFooterBanner.removed
      } : {}),
      smtp_accounts: smtpAccounts.value.map(smtpPayload) }, {
      logo: images.logo.file, headerLogo: boardEnabled.value ? images.headerLogo.file : null, banner: boardEnabled.value ? images.banner.file : null,
      favicon: form.subscription_tier !== 'CORE' && customizeSidebar.value ? images.favicon.file : null,
      menubarLogo: form.subscription_tier !== 'CORE' && customizeSidebar.value ? images.menubarLogo.file || autoMenubarFile.value : null,
      loginSidebar: form.subscription_tier !== 'CORE' ? images.loginSidebar.file : null,
      emailHeaderBanner: isEdit ? images.emailHeaderBanner.file : null,
      emailFooterBanner: isEdit ? images.emailFooterBanner.file : null
    }, isBrand)
    if (!res?.success) throw new Error('Tenant save failed')
    mittBus.emit('tenant-branding-updated')
    ElMessage.success($t('tenantManagement.saved'))
    if (isBrand) editingBrand.value = false
    await goBack()
  } catch {
    console.error('Failed to save tenant')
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
.subscription-tier { width: 100%; }
.tenant-tabs :deep(.el-form-item__label), .tenant-tabs :deep(.image-field > label), .board-heading :deep(.el-checkbox__label) { font-weight: 500; }
.board-section { display: flex; flex-direction: column; gap: 15px; border: 1px solid var(--el-border-color); border-radius: 8px; padding: 20px; }
.board-section + .image-field { margin-top: 24px; }
.board-section + .board-section { margin-top: 24px; }
.board-heading { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; }
.board-section.email-banners { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }
.email-banner-column { min-width: 0; }
.email-banner-column :deep(.el-checkbox) { height: auto; max-width: 100%; }
.email-banner-column :deep(.el-checkbox__label) { white-space: normal; }
.smtp-form :deep(.el-form-item) { max-width: 300px; }
.smtp-account { display: flex; align-items: center; gap: 8px; margin-top: 16px; }
.smtp-account span { min-width: 220px; overflow-wrap: anywhere; }
.smtp-port, .smtp-security { width: 100%; }
.smtp-port :deep(.el-input__inner) { text-align: left; }
.smtp-hint { color: var(--el-text-color-secondary); font-size: 12px; }
.preview-note { margin: 0 0 12px; }
.preview-window { max-height: 70vh; overflow: auto; border: 1px solid var(--el-border-color); }
.preview-board-content { max-width: 1500px; margin: auto; padding: 25px 24px 28px; }
.preview-jobs { width: min(100%, 960px); margin: auto; }
.preview-jobs :deep(.job-card + .job-card) { margin-top: 16px; }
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
