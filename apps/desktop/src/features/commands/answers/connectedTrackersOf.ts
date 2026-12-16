import { INBOX_PROVIDERS, type InboxProvider } from '../../inbox/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: Pick<AppStore, 'currentWorkspaceId' | 'workspaceIntegrations'>;
};

export const connectedTrackersOf = ({ state }: Params): ReadonlyArray<InboxProvider> => {
  const workspaceId = state.currentWorkspaceId;
  const bindings = workspaceId === null ? [] : (state.workspaceIntegrations[workspaceId] ?? []);
  return INBOX_PROVIDERS.filter((provider) =>
    bindings.some((binding) => binding.provider === provider),
  );
};
