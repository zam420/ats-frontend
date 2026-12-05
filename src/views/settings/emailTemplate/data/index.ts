import { useLocale } from '@/hooks/useLocale'
import { TableColumnTypeEnum } from '@/enums/tableColumnTypeEnum'
import { TableColumnFixedEnum } from '@/enums/tableColumnFixedEnum'
import { FormItemTypeEnum } from '@/enums/formItemTypeEnum'
const { $t } = useLocale()

// 邮件模版表格
export const EMAIL_TEMPLATE_TABLE: Table.ColumnProps[] = [
  // 选择框单元格
  {
    columnType: TableColumnTypeEnum.OPERATION,
    label: $t('table.operate'),
    width: 80,
    fixed: TableColumnFixedEnum.LEFT,
    isShow: false
  },
  {
    prop: 'name',
    label: $t('emailTemplate.templateName'),
    filter: false,
    minWidth: 30
  },
  {
    prop: 'owner_name',
    label: $t('interviewProcess.owner'),
    filter: false,
    sortable: false,
    minWidth: 20
  },
  {
    prop: 'email_template_type',
    label: $t('emailTemplate.templateType'),
    filter: false,
    sortable: false,
    hideTooltip: true,
    minWidth: 40
  },
  {
    prop: 'plan_type',
    label: $t('interviewProcess.type'),
    filter: false,
    isShow: false, // only shown on the All tab
    minWidth: 20
  },
  {
    prop: 'description',
    label: $t('interviewProcess.description'),
    filter: false,
    minWidth: 50
  }
]
// The from address options are filled from the filters API
export const EMAIL_FORM: Form.FormItem[] = [
  {
    label: $t('emailTemplate.templateName'),
    prop: 'name',
    required: true,
    maxlength: 100,
    col: 6
  },
  {
    label: $t('interviewProcess.description'),
    prop: 'description',
    maxlength: 300,
    col: 12
  },
  {
    label: $t('interviewProcess.planOwner'),
    prop: 'owner_id',
    type: FormItemTypeEnum.SELECT,
    options: [],
    isHide: true,
    col: 6
  },
  {
    label: $t('emailTemplate.fromEmailAddress'),
    prop: 'from_email_address',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    col: 12
  },
  {
    label: $t('emailTemplate.templateType'),
    prop: 'email_template_type',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    col: 12
  },
  {
    label: $t('emailTemplate.emailSubject'),
    prop: 'subject',
    required: true,
    maxlength: 255,
    col: 24
  }
]
