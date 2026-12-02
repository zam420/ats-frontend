import { createI18n } from 'vue-i18n'
import { getLanguage, getSelectedLocale } from './locale'

import zh from './modules/zh_CN'
import en from './modules/en_US'
import de from './modules/de_DE'
import fr from './modules/fr_FR'
import es from './modules/es_ES'
import pt from './modules/pt_PT'

const i18n = createI18n({
  legacy: false,
  locale: getLanguage(getSelectedLocale()),
  globalInjection: true,
  messages: {
    zh_CN: zh,
    en_US: en,
    de_DE: de,
    fr_FR: fr,
    es_ES: es,
    pt_PT: pt,
  }
})
export default i18n
