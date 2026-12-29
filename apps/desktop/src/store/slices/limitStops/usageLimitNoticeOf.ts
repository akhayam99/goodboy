import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';

type Params = {
  readonly provider: ProviderId;
  readonly resetWords: string | null;
  readonly isHeldByLead: boolean;
};

export const usageLimitNoticeOf = ({ provider, resetWords, isHeldByLead }: Params): string => {
  const reached = `${PROVIDER_LABEL[provider]} is at its usage limit.`;
  if (isHeldByLead) {
    return reached;
  }
  if (resetWords === null) {
    return `${reached} Retry it when the limit resets.`;
  }
  return `${reached} You can continue it ${resetWords} from the session.`;
};
