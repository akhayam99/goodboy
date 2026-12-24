import type { SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import type { Place, SessionTarget } from './types';

type Params = {
  readonly state: AppState;
  readonly place: Extract<Place, { readonly at: 'session' }>;
};

type TargetParams = {
  readonly state: AppState;
  readonly sessionId: SessionId;
  readonly target: SessionTarget;
};

const isTargetGone = ({ state, sessionId, target }: TargetParams): boolean => {
  if (target.kind === 'artifact') {
    const artifacts = state.sessionArtifacts[sessionId];
    const plans = state.sessionPlans[sessionId];
    if (artifacts === undefined || plans === undefined) {
      return false;
    }
    return ![...artifacts, ...plans].some((candidate) => candidate.id === target.artifactId);
  }
  if (target.kind !== 'branch' && target.kind !== 'diff') {
    return false;
  }
  const mounts = state.sessionProjectMounts[sessionId];
  const mountId = target.kind === 'branch' ? target.mountId : null;
  if (mounts === undefined || (mountId === null && target.mountPath === null)) {
    return false;
  }
  return !mounts.some((mount) =>
    mountId === null ? mount.worktreePath === target.mountPath : mount.mountId === mountId,
  );
};

export const isPageGone = ({ state, place }: Params): boolean => {
  const { sessionId, view } = place;
  if (view.target !== null && isTargetGone({ state, sessionId, target: view.target })) {
    return true;
  }
  const agents = state.sessionPhaseRuns[sessionId];
  return (
    view.agentId !== null &&
    agents !== undefined &&
    !agents.some((agent) => agent.id === view.agentId)
  );
};
