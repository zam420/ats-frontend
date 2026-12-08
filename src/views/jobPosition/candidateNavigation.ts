import type { RouteLocationRaw, RouteParamValue } from 'vue-router'
import { ROUTER_CANDIDATES, ROUTER_CANDIDATE_DETAIL, ROUTER_CANDIDATE_PIPELINE, ROUTER_EVALUATIONS, ROUTER_MY_INTERVIEWS } from '@/router/routerName'

export function pipelineCandidateLink(
  boardPath: RouteParamValue | RouteParamValue[],
  jobId: string,
  candidateId: string,
  path: string,
  tab: string,
  fromSidebar: boolean,
  evaluating = false
): RouteLocationRaw {
  return {
    name: ROUTER_CANDIDATE_DETAIL, params: { boardPath, jobId, candidateId },
    state: { candidatePipelineFromSidebar: fromSidebar, candidateEvaluationTab: evaluating, returnToTab: { path, tab } }
  }
}

export function candidateDetailBack(
  from: unknown,
  canViewPipeline: boolean,
  boardPath: RouteParamValue | RouteParamValue[],
  jobId: string,
  returnToTab: { path: string; tab: string } | null,
  fromSidebar: boolean
): RouteLocationRaw {
  if (from === 'candidates' && canViewPipeline) {
    return { name: ROUTER_CANDIDATES, params: { boardPath }, state: { atsSelectedTab: returnToTab } }
  }
  if (from === 'evaluations' && canViewPipeline) {
    return { name: ROUTER_EVALUATIONS, params: { boardPath }, state: { atsSelectedTab: returnToTab } }
  }
  if (from === 'interviews' || !canViewPipeline) {
    return { name: ROUTER_MY_INTERVIEWS, params: { boardPath }, state: { atsSelectedTab: returnToTab } }
  }
  return {
    name: ROUTER_CANDIDATE_PIPELINE, params: { boardPath, jobId },
    state: { candidatePipelineFromSidebar: fromSidebar, atsSelectedTab: returnToTab }
  }
}
