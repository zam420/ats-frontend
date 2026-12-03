import { defineStore } from 'pinia'
import type JobPosition from '@/api/interface/jobPosition'

export const useCandidateSearchStore = defineStore('candidateSearch', {
  state: () => ({ pending: null as JobPosition.JobSearch | null })
})
