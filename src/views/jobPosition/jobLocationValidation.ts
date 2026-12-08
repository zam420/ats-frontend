import { WorkLocationEnum } from '@/enums/workLocationEnum'

export const isRemoteOnlyOnsite = (locations: number[], arrangement: number | undefined): boolean =>
  locations.length > 0 && locations.every(location => location === WorkLocationEnum.REMOTE) && arrangement === 0
