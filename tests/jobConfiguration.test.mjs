import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { parse, compileTemplate } from '@vue/compiler-sfc'

test('job configuration fields and remote-only validation', async () => {
  const server = await createServer({
    configFile: false, logLevel: 'error',
    plugins: [{
      name: 'job-location-test',
      enforce: 'pre',
      resolveId(id) { if (id.replaceAll('\\', '/').endsWith('/enums/workLocationEnum')) return '\0locations' },
      load(id) { if (id === '\0locations') return 'export const WorkLocationEnum = { REMOTE: 0 }; export const WorkLocation = {}' }
    }, {
      name: 'job-locale-test',
      enforce: 'pre',
      resolveId(id) { if (id.replaceAll('\\', '/').endsWith('/hooks/useLocale')) return '\0locale' },
      load(id) { if (id === '\0locale') return 'export const useLocale = () => ({ $t: key => key })' }
    }, {
      name: 'job-common-test',
      enforce: 'pre',
      resolveId(id) { if (id.replaceAll('\\', '/').endsWith('/api/modules/common')) return '\0common' },
      load(id) { if (id === '\0common') return 'export const getWorkLocationList = () => []' }
    }],
    resolve: { alias: { '@': resolve('src') } },
    server: { middlewareMode: true, hmr: false }
  })
  try {
    const { isRemoteOnlyOnsite } = await server.ssrLoadModule('/src/views/jobPosition/jobLocationValidation.ts')
    assert.equal(isRemoteOnlyOnsite([0], 0), true)
    assert.equal(isRemoteOnlyOnsite([0, 0], 0), true)
    assert.equal(isRemoteOnlyOnsite([], 0), false)
    assert.equal(isRemoteOnlyOnsite([0], 1), false)
    assert.equal(isRemoteOnlyOnsite([0, 501], 0), false)
    assert.equal(isRemoteOnlyOnsite([501], 0), false)
    const fields = await server.ssrLoadModule('/src/views/jobPosition/data/index.ts')
    const basic = fields.JOB_POSITION_BASIC_FORM
    assert.equal(basic.findIndex(field => field.prop === 'expat_sponsorship') + 1,
      basic.findIndex(field => field.prop === 'work_location'))
    assert.equal(basic.find(field => field.prop === 'expat_sponsorship').value, 0)
    const internal = fields.JOB_POSITION_INTERNAL_DETAILS_FORM
    for (const prop of ['min_salary', 'max_salary']) {
      assert.equal(internal.find(field => field.prop === prop).maxlength, 50)
      assert.notEqual(internal.find(field => field.prop === prop).required, true)
    }
    assert.equal(internal.find(field => field.prop === 'salary_currency').clearable, true)
    assert.equal(internal.findIndex(field => field.prop === 'department') + 1,
      internal.findIndex(field => field.prop === 'application_questions_display_mode'))
    const source = readFileSync(resolve('src/views/jobPosition/components/JobForm.vue'), 'utf8')
    assert.match(source, /isRemoteOnlyOnsite\(baseForm\.work_location/)
    assert.match(source, /setOptions\(state\.internalDetailsForm, 'salary_currency', data\.currency_types\)/)
    const { descriptor, errors } = parse(source)
    assert.deepEqual(errors, [])
    assert.deepEqual(compileTemplate({ source: descriptor.template.content, filename: 'JobForm.vue', id: 'test' }).errors, [])
    assert.match(descriptor.template.content, /jobPosition\.automatedEmails/)
    assert.doesNotMatch(descriptor.template.content, /jobPosition\.jobDisplayConfiguration/)
    const { automatedEmailRows, emailTemplatesFor, automatedEmailPayload } = await server.ssrLoadModule('/src/views/jobPosition/automatedEmails.ts')
    assert.deepEqual(automatedEmailRows.map(row => row.map(item => item.key)), [
      ['application_acknowledgement_template'],
      ['rejection_template', 'future_hire_rejection_template'],
      ['online_evaluation_invite_template', 'onsite_evaluation_invite_template']
    ])
    const templates = [
      { id: 'ack', name: 'Ack', email_template_type: 'APPLICATION_ACKNOWLEDGEMTN' },
      { id: 'reject', name: 'Reject', email_template_type: 'REJECTION' },
      { id: 'online', name: 'Online', email_template_type: 'ONLINE_EVALUATION_INVITE' },
      { id: 'onsite', name: 'Onsite', email_template_type: 'ONSITE_EVALUATION_INVITE' }
    ]
    for (const template of templates) {
      assert.deepEqual(emailTemplatesFor(templates, template.email_template_type), [template])
    }
    const selections = { application_acknowledgement_template: 'ack', rejection_template: 'reject',
      future_hire_rejection_template: null, online_evaluation_invite_template: 'online', onsite_evaluation_invite_template: null }
    const enabled = { application_acknowledgement_template: true, rejection_template: true,
      future_hire_rejection_template: true, online_evaluation_invite_template: false, onsite_evaluation_invite_template: false }
    assert.equal(automatedEmailPayload(selections, enabled), null)
    selections.future_hire_rejection_template = 'reject'
    assert.deepEqual(automatedEmailPayload(selections, enabled), { ...selections, online_evaluation_invite_template: null })
    enabled.rejection_template = false
    assert.deepEqual(automatedEmailPayload(selections, enabled), {
      ...selections, rejection_template: null, online_evaluation_invite_template: null
    })
    selections.future_hire_rejection_template = null
    assert.equal(automatedEmailPayload(selections, enabled), null)
    enabled.future_hire_rejection_template = false
    assert.deepEqual(automatedEmailPayload(selections, enabled), {
      ...selections, rejection_template: null, online_evaluation_invite_template: null
    })
  } finally {
    await server.close()
  }
})
