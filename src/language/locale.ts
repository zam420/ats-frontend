import type { LanguageType } from '@/store/interface'

export type AppLocale = 'en-US' | 'zh-CN' | 'fr-FR' | 'de-DE' | 'es-ES' | 'pt-PT'

const readSelectedLocale = (): AppLocale => {
  const locale = localStorage.getItem('locale')
  switch (locale) {
    case 'zh-CN':
    case 'zh':
      return 'zh-CN'
    case 'fr-FR':
      return 'fr-FR'
    case 'de-DE':
      return 'de-DE'
    case 'pt-PT':
      return 'pt-PT'
    case 'es-ES':
      return 'es-ES'
    default:
      return 'en-US'
  }
}

let selectedLocale = readSelectedLocale()

export const getSelectedLocale = (): AppLocale => selectedLocale

export const setSelectedLocale = (locale: AppLocale) => {
  localStorage.setItem('locale', locale)
  selectedLocale = locale
}

export const getLanguage = (locale: AppLocale): LanguageType => {
  switch (locale) {
    case 'zh-CN':
      return 'zh_CN'
    case 'en-US':
      return 'en_US'
    case 'fr-FR':
      return 'fr_FR'
    case 'de-DE':
      return 'de_DE'
    case 'es-ES':
      return 'es_ES'
    case 'pt-PT':
      return 'pt_PT'
    default:
      return 'en_US'
  }
}

export const isCreateOrEditRoute = (path: string): boolean =>
  !/\/preview\//i.test(path) && /\/(?:create|edit)(?:\/:[^/]+)?\/?$/i.test(path)
