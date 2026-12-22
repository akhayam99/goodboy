import { DEFAULT_SESSION_PROVIDER_PREFERENCE, firstOnProvider } from '@goodboy/core/providers';
import type { ProviderId, Session } from '@goodboy/types';
import type { AppState } from '../../../store/types';

type Params = {
  readonly state: AppState;
  readonly session: Session | null;
};

export const agentProviderOf = ({ state, session }: Params): ProviderId => {
  if (session !== null) {
    return session.providerPreference.defaultProvider;
  }
  const workspaceId = state.currentWorkspaceId;
  const overrides = workspaceId === null ? null : (state.workspaceOverrides[workspaceId] ?? null);
  return (
    firstOnProvider({ policy: overrides?.providerPool ?? null }) ??
    overrides?.defaultProviderId ??
    DEFAULT_SESSION_PROVIDER_PREFERENCE.defaultProvider
  );
};
