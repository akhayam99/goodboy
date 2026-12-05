import type { AgentId, SessionId, WorkflowRunId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { autoRootsOf } from '../auto/autoRootsOf';

type Params = {
  readonly state: Pick<AppState, 'sessions' | 'sessionPhaseRuns' | 'agentKindOverride'>;
  readonly sessionId: SessionId;
};

export type LatestRun =
  | { readonly kind: 'lead'; readonly agentId: AgentId }
  | { readonly kind: 'run'; readonly runId: WorkflowRunId };

const NO_AGENTS: AppState['sessionPhaseRuns'][SessionId] = [];

export const latestRunOf = ({ state, sessionId }: Params): LatestRun | null => {
  const lead = autoRootsOf({
    agents: state.sessionPhaseRuns[sessionId] ?? NO_AGENTS,
    kindOverride: state.agentKindOverride,
  })[0];
  if (lead !== undefined) {
    return { kind: 'lead', agentId: lead.id };
  }
  const run = (sessionById(state.sessions, sessionId)?.workflowRuns ?? [])
    .filter((candidate) => candidate.discardedAt == null)
    .sort((a, b) => b.ordinal - a.ordinal)[0];
  return run === undefined ? null : { kind: 'run', runId: run.id };
};
