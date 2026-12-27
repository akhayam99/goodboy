import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';
import type { LimitStopOutcome } from './types';

type Params = {
  readonly provider: ProviderId;
  readonly outcome: LimitStopOutcome;
  readonly resetWords: string | null;
};

export const usageLimitNoticeOf = ({ provider, outcome, resetWords }: Params): string => {
  const reached = `${PROVIDER_LABEL[provider]} is at its usage limit.`;
  if (resetWords === null) {
    return `${reached} Retry it when the limit resets.`;
  }
  return outcome === 'scheduled'
    ? `${reached} The agent continues ${resetWords}.`
    : `${reached} You can continue it ${resetWords} from the session.`;
};
