import { isReadOnlyEnforced } from '@goodboy/core/auto';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { selectResolution } from '../../../store/runtime/models/selectResolution';
import type { ModelState } from '../../../store/runtime/models/selectModelContext';

type Params = {
  readonly state: ModelState;
  readonly workspaceId: WorkspaceId;
};

type MailCheckModel = {
  readonly provider: ProviderId;
  readonly model: string;
};

export const mailCheckModelOf = ({ state, workspaceId }: Params): MailCheckModel | null => {
  const providers = (state.providers ?? [])
    .map((provider) => provider.id)
    .filter((provider) => isReadOnlyEnforced({ provider }));
  const { provider, model } = selectResolution({
    state,
    workspaceId,
    slot: { kind: 'role', id: 'investigator' },
    providers,
  });
  return providers.includes(provider) ? { provider, model } : null;
};
