import type { PipelineStage } from '@/api/modules/candidatePipeline'

type OrderedStage = Pick<PipelineStage, 'stage_type' | 'order'>

export const closureAction = (stage: OrderedStage, stages: OrderedStage[]): 'cancelOffer' | 'notJoining' | undefined => {
  const evaluating = stages.find(item => item.stage_type === 'EVALUATING')
  const hired = stages.find(item => item.stage_type === 'HIRED')
  const onboarded = stages.find(item => item.stage_type === 'ONBOARDED')
  if (evaluating && hired && stage.order > evaluating.order && stage.order < hired.order) return 'cancelOffer'
  if (hired && onboarded && stage.order >= hired.order && stage.order < onboarded.order) return 'notJoining'
}
