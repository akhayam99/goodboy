import type { FailoverCause } from '@goodboy/core/auto';
import type { ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { modelLabel } from '../utils/chat-constants';

type Params = {
  readonly from: ProviderId;
  readonly cause: FailoverCause;
  readonly to: ProviderId | null;
  readonly model: string | null;
};

const WHY: Readonly<Record<FailoverCause, string>> = {
  authentication: 'is signed out',
  usage_limit: 'is out of quota',
  rate_limit: 'is rate limited',
  unreachable: 'cannot be reached',
  model_not_available: 'does not offer this model on your account',
};

export const providerMoveLineOf = ({ from, cause, to, model }: Params): string => {
  if (to === null) {
    return `${PROVIDER_LABEL[from]} asked for a sign in. The work went on after it.`;
  }
  const target =
    model === null ? PROVIDER_LABEL[to] : `${modelLabel(model, to)} on ${PROVIDER_LABEL[to]}`;
  return `${PROVIDER_LABEL[from]} ${WHY[cause]}. Moved to ${target}.`;
};
