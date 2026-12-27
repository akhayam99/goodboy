import { providerFlags } from '@goodboy/core/providers';
import type { OnceLimits } from '@goodboy/core/permissions';
import type { AgentId, ProviderRunId, SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { sessionById } from '../sessions/sessionIndex';
import { shownToolModeOf } from './shownToolModeOf';

export type OnceLimitsState = Pick<
  AppState,
  | 'sessions'
  | 'sessionPhaseRuns'
  | 'workspaces'
  | 'workspaceValues'
  | 'autoTreeViews'
  | 'runRouting'
>;

type Params = {
  readonly state: OnceLimitsState;
  readonly sessionId: SessionId | null;
  readonly agentId: AgentId | null;
  readonly runId: ProviderRunId;
};

export const onceLimitsOf = ({ state, sessionId, agentId, runId }: Params): OnceLimits => {
  if (sessionId === null || agentId === null) {
    return { isReadOnly: false, isNameOnly: false };
  }
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  const provider =
    state.runRouting[agentId]?.[runId]?.provider ??
    agent?.providerSessionProviderId ??
    sessionById(state.sessions, sessionId)?.providerPreference.defaultProvider;
  return {
    isReadOnly: shownToolModeOf({ state, sessionId }) === 'plan',
    isNameOnly:
      provider !== undefined &&
      provider !== 'openai' &&
      providerFlags({ id: provider }).hasAcpAgent,
  };
};
