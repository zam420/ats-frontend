import type JobPosition from '@/api/interface/jobPosition'
import { getJobsFilters } from '@/api/modules/jobs'

export const emptyJobSearch = (): JobPosition.JobSearch => ({
  title: '', workLocations: [], employmentTypes: [], workArrangementTypes: [],
  experienceLevelTypes: [], jobFunctions: [], expatSponsorshipTypes: [], jobStatuses: [], jobPostedDateType: undefined
})

export const copyJobSearch = (search: JobPosition.JobSearch): JobPosition.JobSearch => ({
  title: search.title.trim(), workLocations: [...search.workLocations],
  employmentTypes: [...search.employmentTypes], workArrangementTypes: [...search.workArrangementTypes],
  experienceLevelTypes: [...search.experienceLevelTypes], jobFunctions: [...(search.jobFunctions ?? [])],
  expatSponsorshipTypes: [...(search.expatSponsorshipTypes ?? [])], jobStatuses: [],
  jobPostedDateType: search.jobPostedDateType
})

export const loadJobSearchFields = async (): Promise<JobPosition.JobSearchFields> => {
  const response = await getJobsFilters()
  const result = response?.result
  if (!response?.success || !result || !Array.isArray(result.employment_types) ||
      !Array.isArray(result.work_arrangement_types) || !Array.isArray(result.experience_level_types) || !Array.isArray(result.job_functions) ||
      !Array.isArray(result.expat_sponsorship_types) ||
      !Array.isArray(result.screening_question_types) || !Array.isArray(result.job_posted_date_types)) throw new Error('Job filter options missing')
  return result
}
