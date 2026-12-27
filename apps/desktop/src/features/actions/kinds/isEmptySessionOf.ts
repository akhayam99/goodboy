import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const isEmptySessionOf = ({ state, sessionId }: Params): boolean => {
  const agents = state.sessionPhaseRuns[sessionId];
  const artifacts = state.sessionArtifacts[sessionId];
  const plans = state.sessionPlans[sessionId];
  const mounts = state.sessionProjectMounts[sessionId];
  if (
    agents === undefined ||
    artifacts === undefined ||
    plans === undefined ||
    mounts === undefined
  ) {
    return false;
  }
  return (
    agents.every((agent) => agent.deletedAt != null) &&
    artifacts.length === 0 &&
    plans.length === 0 &&
    mounts.length === 0 &&
    (state.sessionBranches[sessionId] ?? '').trim() === ''
  );
};
