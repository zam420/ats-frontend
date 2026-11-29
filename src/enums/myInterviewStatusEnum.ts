import { useLocale } from '@/hooks/useLocale'

const { $t } = useLocale()
export enum InterviewMode {
  FACE_TO_FACE,
  ONLINE
}

export enum FeedbackResultEnum {
  PASS,
  HOLD,
  FAIL
}

export const FeedbackResult: Record<string, CommonEnum.enumItem> = {
  [FeedbackResultEnum.PASS]: {
    value: FeedbackResultEnum.PASS,
    name: $t('receivedFeedbackStatusEnum.pass'),
    status: 'success'
  },
  [FeedbackResultEnum.HOLD]: {
    value: FeedbackResultEnum.HOLD,
    name: $t('receivedFeedbackStatusEnum.hold'),
    status: 'warning'
  },
  [FeedbackResultEnum.FAIL]: {
    value: FeedbackResultEnum.FAIL,
    name: $t('receivedFeedbackStatusEnum.fail'),
    status: 'danger'
  }
}
