import { mergeLayers } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { selectModelContext } from '../../runtime/models/selectModelContext';
import type { HelperPoolParams } from './helperPoolTypes';
import { providerOutageOf, type ProviderOutage } from './providerOutageOf';

type Params = HelperPoolParams & {
  readonly providerId: ProviderId;
};

export const helperOutageOf = ({
  get,
  sessionId,
  workspaceId = null,
  providerId,
}: Params): ProviderOutage | null => {
  const { layers } = selectModelContext({ state: get(), sessionId, workspaceId });
  return providerOutageOf({
    state: get(),
    providerId,
    policy: mergeLayers(layers).providerPool,
    nowMs: Date.now(),
  });
};
