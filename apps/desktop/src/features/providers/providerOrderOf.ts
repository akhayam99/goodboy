import { mergeLayers, providerCandidates } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { selectModelContext, type ModelState } from '../../store/runtime/models/selectModelContext';

type Params = {
  readonly state: ModelState;
  readonly workspaceId: WorkspaceId;
};

export const providerOrderOf = ({ state, workspaceId }: Params): ReadonlyArray<ProviderId> => {
  const { layers, context } = selectModelContext({ state, workspaceId });
  const merged = mergeLayers(layers);
  return providerCandidates({
    defaultProvider: merged.defaultProviderId ?? context.defaultProvider ?? 'anthropic',
    connected: context.connected ?? [],
    ...(context.atLimit != null && { atLimit: context.atLimit }),
    policy: merged.providerPool,
  });
};
