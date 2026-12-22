import { isModelHidden, planTurnFallback } from '@goodboy/core/providers';
import type { ModelKey, ProviderId } from '@goodboy/types';
import type { AppStore } from '../../../store';
import { selectNoAccessModels } from '../../providers/selectNoAccessModels';

type Params = {
  readonly state: AppStore;
  readonly provider: ProviderId;
  readonly key: ModelKey;
  readonly isThinkerWanted: boolean;
};

export const refusedFallbackModel = ({ state, provider, key, isThinkerWanted }: Params) => {
  const refused = selectNoAccessModels({ state });
  if (!isModelHidden({ provider, hidden: refused, key })) {
    return null;
  }
  const plan = planTurnFallback({
    failure: 'model_not_available',
    provider,
    model: key,
    connectedProviders: [provider],
    attempt: 0,
    wantsThinker: isThinkerWanted,
    hidden: refused,
    refused,
  });
  return plan?.provider === provider ? plan.model : null;
};
