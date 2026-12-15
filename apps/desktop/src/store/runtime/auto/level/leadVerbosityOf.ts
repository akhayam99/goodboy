import type { AgentId, SessionId, VerbosityLevel } from '@goodboy/types';
import type { AppStore } from '../../../store';
import { selectResolvedSettings } from '../../../slices/overrides/selectResolvedSettings';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
};

export const leadVerbosityOf = ({ state, sessionId, agentId }: Params): VerbosityLevel => {
  const agent = (state.sessionPhaseRuns[sessionId] ?? []).find((run) => run.id === agentId);
  return (
    agent?.verbosity ?? selectResolvedSettings({ state, sessionId })?.defaultVerbosity ?? 'normal'
  );
};
