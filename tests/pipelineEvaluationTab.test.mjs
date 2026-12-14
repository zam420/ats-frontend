import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { compile, createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { parse } from '@vue/compiler-sfc'
import { createI18n } from 'vue-i18n'
import en from '../src/language/modules/en_US.ts'
import de from '../src/language/modules/de_DE.ts'
import es from '../src/language/modules/es_ES.ts'
import fr from '../src/language/modules/fr_FR.ts'
import pt from '../src/language/modules/pt_PT.ts'
import zh from '../src/language/modules/zh_CN.ts'

test('evaluations tab shows the number of evaluation rows in every locale', async () => {
  const source = readFileSync(new URL('../src/views/jobPosition/CandidatePipeline.vue', import.meta.url), 'utf8')
  const template = parse(source).descriptor.template.content
  const openingTag = template.match(/<el-tab-pane name="evaluations"[^>]*>/)[0]
  const render = compile(`${openingTag}</el-tab-pane>`)
  for (const [locale, messages, expected] of [
    ['en', en, 'Evaluations'], ['de', de, 'Bewertungen'], ['es', es, 'Evaluaciones'],
    ['fr', fr, 'Évaluations'], ['pt', pt, 'Avaliações'], ['zh', zh, '评估']
  ]) {
    for (const count of [0, 3]) {
      const app = createSSRApp({ setup: () => ({ board: { evaluations: Array(count).fill({}) } }), render })
      app.use(createI18n({ legacy: false, locale, messages: { [locale]: messages } }))
      app.component('ElTabPane', defineComponent({
        props: ['label'],
        setup: props => () => h('span', props.label)
      }))
      const parentheses = locale === 'zh' ? [`（`, `）`] : [' (', ')']
      assert.equal(await renderToString(app), `<span>${expected}${parentheses[0]}${count}${parentheses[1]}</span>`)
    }
  }
})
