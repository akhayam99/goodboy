import type { Session, SessionStageInfo } from '@goodboy/types';
import type { AppState } from '../../../store/types';
import { cachedBranchFactsOf } from '../../../store/slices/session-view/cachedBranchFactsOf';
import type { AttentionTarget } from '../attentionTarget';
import { runningAgentsOf } from './runningAgentsOf';

type Params = {
  readonly state: AppState;
  readonly session: Session;
  readonly info: SessionStageInfo;
};

type StateWordTarget = Pick<AttentionTarget, 'reason' | 'agentId' | 'place'>;

export const stateWordTargetOf = ({ state, session, info }: Params): StateWordTarget | null => {
  if (info.attention !== null && info.attention !== 'pr-queued') {
    return { reason: info.attention, agentId: null };
  }
  if (info.stage === 'running') {
    const [agent] = runningAgentsOf({ state, sessionId: session.id });
    return agent === undefined ? null : { reason: null, agentId: agent.id };
  }
  if (info.prState === null) {
    return null;
  }
  const { staged } = cachedBranchFactsOf({ state, session });
  return {
    reason: null,
    agentId: null,
    place: { reason: 'pr-opened', mountId: staged?.mountId ?? null },
  };
};
