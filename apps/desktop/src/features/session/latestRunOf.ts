import type { AgentId, SessionId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { autoRootsOf } from '../auto/autoRootsOf';

type Params = {
  readonly state: Pick<AppState, 'sessionPhaseRuns' | 'agentKindOverride'>;
  readonly sessionId: SessionId;
};

export type LatestRun = { readonly kind: 'lead'; readonly agentId: AgentId };

const NO_AGENTS: AppState['sessionPhaseRuns'][SessionId] = [];

export const latestRunOf = ({ state, sessionId }: Params): LatestRun | null => {
  const lead = autoRootsOf({
    agents: state.sessionPhaseRuns[sessionId] ?? NO_AGENTS,
    kindOverride: state.agentKindOverride,
  })[0];
  return lead === undefined ? null : { kind: 'lead', agentId: lead.id };
};
