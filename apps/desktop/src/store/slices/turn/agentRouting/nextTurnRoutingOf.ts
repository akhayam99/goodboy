import type { ProviderId, Session } from '@goodboy/types';
import { getDefaultTurnModel, resolveModelForProvider } from '@goodboy/core/providers';
import { agentPinApplies } from '../agentPinApplies';

type RoutePick = {
  readonly provider: ProviderId | null;
  readonly model: string | null;
};

type Params = {
  readonly chosen: RoutePick;
  readonly pinned: RoutePick;
  readonly preference: Session['providerPreference'];
};

export type NextTurnRouting = {
  readonly provider: ProviderId;
  readonly storedId: string;
  readonly model: string;
};

export const nextTurnRoutingOf = ({ chosen, pinned, preference }: Params): NextTurnRouting => {
  const { defaultProvider } = preference;
  const provider = chosen.provider ?? pinned.provider ?? defaultProvider;
  const isPinned = agentPinApplies({
    agentModelPin: pinned.model,
    agentProvider: pinned.provider,
    provider,
  });
  const fallback =
    provider === defaultProvider
      ? (preference.defaultModel ?? getDefaultTurnModel({ id: defaultProvider }))
      : getDefaultTurnModel({ id: provider });
  const storedId = chosen.model ?? (isPinned ? pinned.model : null) ?? fallback;
  return { provider, storedId, model: resolveModelForProvider({ provider, modelId: storedId }) };
};
