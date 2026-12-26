import { mergeLayers, providerCandidates, providerFlags } from '@goodboy/core/providers';
import type { TaskModelPreference, WorkspaceId } from '@goodboy/types';
import { resolutionAsTask } from '../../providers/resolutionAsTask';
import { providersCoolingDown } from '../../providers/taskModelRouting';
import {
  selectModelContext,
  type ModelState,
} from '../../../store/runtime/models/selectModelContext';
import { selectResolution } from '../../../store/runtime/models/selectResolution';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: ModelState & Pick<AppStore, 'providerCooldowns' | 'helperProviderFailures'>;
  readonly workspaceId: WorkspaceId;
};

export const mailReaderModelsOf = ({
  state,
  workspaceId,
}: Params): ReadonlyArray<TaskModelPreference> => {
  const { layers, context } = selectModelContext({ state, workspaceId });
  const merged = mergeLayers(layers);
  const ordered = providerCandidates({
    defaultProvider: merged.defaultProviderId ?? context.defaultProvider ?? 'anthropic',
    connected: context.connected ?? [],
    ...(context.atLimit != null && { atLimit: context.atLimit }),
    policy: merged.providerPool,
  }).filter((providerId) => providerFlags({ id: providerId }).canRunWithoutTools);
  const models = ordered.flatMap((providerId) => {
    const resolution = selectResolution({
      state,
      workspaceId,
      slot: { kind: 'task', id: 'prose_polish' },
      providers: [providerId],
    });
    return resolution.provider === providerId ? [resolutionAsTask({ resolution })] : [];
  });
  const nowMs = Date.now();
  const cooling = [
    ...providersCoolingDown({ cooldowns: state.providerCooldowns, nowMs }),
    ...providersCoolingDown({ cooldowns: state.helperProviderFailures ?? {}, nowMs }),
  ];
  return [
    ...models.filter((model) => !cooling.includes(model.providerId)),
    ...models.filter((model) => cooling.includes(model.providerId)),
  ];
};
