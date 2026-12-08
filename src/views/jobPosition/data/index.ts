import { useLocale } from '@/hooks/useLocale'
import { TableColumnTypeEnum } from '@/enums/tableColumnTypeEnum'
import { TableColumnFixedEnum } from '@/enums/tableColumnFixedEnum'
import { FormItemTypeEnum } from '@/enums/formItemTypeEnum'
import { ROUTER_JOB_POSITION_DETAIL } from '@/router/routerName'
import {
  getWorkLocationList
} from '@/api/modules/common'
import { WorkLocation } from '@/enums/workLocationEnum'

const { $t } = useLocale()

// 表格
export const JOB_POSITION_TABLE: Table.ColumnProps[] = [
  // 选择框单元格
  // {
  //   prop: TableColumnTypeEnum.SELECTION,
  //   columnType: TableColumnTypeEnum.SELECTION,
  //   width: 40,
  //   fixed: TableColumnFixedEnum.LEFT,
  //   export: false
  // },
  {
    columnType: TableColumnTypeEnum.OPERATION,
    label: $t('table.operate'),
    width: 120,
    fixed: TableColumnFixedEnum.LEFT,
    isShow: true
  },
  {
    prop: 'title',
    label: $t('jobPosition.jobTitle'),
    link: ROUTER_JOB_POSITION_DETAIL,
    width: 250,
    hideTooltip: true
  },
  {
    prop: 'application_count',
    label: $t('candidatePipeline.applications'),
    width: 130,
    hideTooltip: true,
    filter: false,
    type: FormItemTypeEnum.NUMBER
  },
  {
    prop: 'employment_type_name',
    label: $t('jobPosition.employmentType'),
    width: 155,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT
  },
  {
    prop: 'work_arrangement_type_name',
    label: $t('jobPosition.workArrangement'),
    width: 160,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT
  },
  {
    prop: 'experience_level_type_name',
    label: $t('jobPosition.experienceLevel'),
    width: 150,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT
  },
  {
    prop: 'job_function_name',
    label: $t('jobPosition.jobFunction'),
    width: 180,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT
  },
  {
    prop: 'work_location',
    label: $t('jobPosition.workLocation'),
    width: 180,
    sortable: false,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT,
    options: Object.values(WorkLocation).map(location => ({ value: location.value, label: location.name }))
  },
  {
    prop: 'status',
    label: $t('jobPosition.status'),
    width: 100,
    hideTooltip: true,
    type: FormItemTypeEnum.MULTIPLE_SELECT
  },
  {
    prop: 'published_at',
    label: $t('jobPosition.publishDate'),
    width: 160,
    hideTooltip: true,
    type: FormItemTypeEnum.SELECT
  },
  {
    prop: 'owner_name',
    label: $t('jobPosition.owner'),
    width: 180,
    hideTooltip: true
  },
]

// 工作职位表单
export const JOB_POSITION_BASIC_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.jobTitle'),
    prop: 'title',
    maxlength: 100,
    required: true,
    col: 9,
    md: 9
  },
  {
    label: $t('jobPosition.employmentType'),
    prop: 'employment_type_id',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    col: 3,
    md: 3
  },
  {
    label: $t('jobPosition.workArrangement'),
    prop: 'work_arrangement_type_id',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    col: 3,
    md: 3
  },
  {
    label: $t('jobPosition.experienceLevel'),
    prop: 'experience_level_type',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    col: 3,
    md: 3
  },
  {
    label: $t('jobPosition.jobFunction'),
    prop: 'job_function',
    type: FormItemTypeEnum.SELECT,
    options: [],
    fitInputWidth: true,
    popperClass: 'job-function-dropdown',
    popperOptions: {
      modifiers: [{ name: 'flip', options: { fallbackPlacements: ['top-start'] } }]
    },
    required: true,
    col: 3,
    md: 3
  },
  {
    label: $t('jobPosition.expatSponsorship'),
    prop: 'expat_sponsorship',
    type: FormItemTypeEnum.SELECT,
    options: [],
    value: 0,
    col: 3,
    md: 3
  },
  {
    label: $t('jobPosition.workLocation'),
    prop: 'work_location',
    type: FormItemTypeEnum.TREE_MULTIPLE_SELECT,
    getOptions: getWorkLocationList,
    optionKey: 'value',
    optionName: 'name',
    enum: WorkLocation,
    required: true,
    col: 3,
    md: 3
  }
]
// 职位描述
export const JOB_POSITION_DETAIL_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.jobDescription'),
    prop: 'description',
    type: FormItemTypeEnum.TEXTAREA,
    required: true,
    col: 12,
    maxlength: 10000
  }
]
export const JOB_POSITION_INTERNAL_DETAILS_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.requisitionId'),
    prop: 'requisition_id',
    maxlength: 20,
    required: true
  },
  {
    label: $t('jobPosition.numOfOpenings'),
    prop: 'num_of_openings',
    type: FormItemTypeEnum.NUMBER,
    useNumericValue: true,
    value: 1,
    min: 1,
    max: 50,
    required: true
  },
  {
    label: $t('jobPosition.department'),
    prop: 'department',
    type: FormItemTypeEnum.TREE_SELECT,
    options: [],
    required: true
  },
  {
    label: $t('jobPosition.screeningDisplayMode'),
    prop: 'application_questions_display_mode',
    type: FormItemTypeEnum.SELECT,
    options: [],
    value: 1,
    required: true
  },
  {
    label: $t('jobPosition.minSalary'),
    prop: 'min_salary',
    maxlength: 50
  },
  {
    label: $t('jobPosition.maxSalary'),
    prop: 'max_salary',
    maxlength: 50
  },
  {
    label: $t('jobPosition.salaryCurrency'),
    prop: 'salary_currency',
    type: FormItemTypeEnum.SELECT,
    options: [],
    clearable: true
  }
]
// 职位其他信息
export const JOB_POSITION_HIRING_TEAM_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.HRRecruiter'),
    prop: 'recruiters',
    type: FormItemTypeEnum.MULTIPLE_SELECT,
    options: [],
    required: true,
    maxTags: 2,
    clearable: true,
    col: 12
  },
  {
    label: $t('jobPosition.hiringManagers'),
    prop: 'hiring_managers',
    type: FormItemTypeEnum.MULTIPLE_SELECT,
    options: [],
    required: true,
    maxTags: 2,
    clearable: true,
    col: 12
  }
]
export const JOB_POSITION_PIPELINE_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.recruitmentPipeline'),
    prop: 'recruitment_pipeline_id',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    md: 8
  }
]
export const JOB_POSITION_EVALUATION_FORM: Form.FormItem[] = [
  {
    label: $t('jobPosition.interviewProcessTemplate'),
    prop: 'evaluation_plan_id',
    type: FormItemTypeEnum.SELECT,
    options: [],
    required: true,
    md: 8
  }
]

// 工作职位详情
export const JOB_POSITION_CREATED_DETAIL: Form.DetailItem[] = [
  {
    label: $t('table.createdBy'),
    prop: 'created_by_name'
  },
  {
    label: $t('table.createdAt'),
    prop: 'created_at',
    isLine: true
  },
  {
    label: $t('table.lastModifiedAt'),
    prop: 'last_modified_at',
    isLine: true
  }
]
// 工作职位详情
export const JOB_POSITION_BASIC_DETAIL: Form.DetailItem[] = [
  {
    label: $t('jobPosition.employmentType'),
    prop: 'employment_type_name',
    col: 8
  },
  {
    label: $t('jobPosition.workLocation'),
    prop: 'work_location',
    enum: WorkLocation,
    col: 16
  }
]
// 职位描述
export const JOB_POSITION_DETAIL_DETAIL: Form.DetailItem[] = [
  {
    label: $t('jobPosition.jobDescription'),
    prop: 'description',
    isFontBold: true,
    col: 24,
    slotName: 'rich'
  }
]
// 职位其他信息详情
export const JOB_POSITION_OTHER_DETAIL: Form.DetailItem[] = [
  {
    label: $t('jobPosition.HRRecruiter'),
    prop: 'hr_recruiter_name',
    col: 8
  },
  {
    label: $t('jobPosition.interviewProcessTemplate'),
    prop: 'interview_process_templates',
    col: 8,
  }
]

// 职位其他信息详情
export const JOB_POSITION_QUESTIONS_DETAIL: Form.DetailItem[] = [
  {
    label: $t('jobPosition.question', { number: 1 }),
    prop: 'question1',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 2 }),
    prop: 'question2',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 3 }),
    prop: 'question3',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 4 }),
    prop: 'question4',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 5 }),
    prop: 'question5',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 6 }),
    prop: 'question6',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 7 }),
    prop: 'question7',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 8 }),
    prop: 'question8',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 9 }),
    prop: 'question9',
    col: 8
  },
  {
    label: $t('jobPosition.question', { number: 10 }),
    prop: 'question10',
    col: 8
  }
]
