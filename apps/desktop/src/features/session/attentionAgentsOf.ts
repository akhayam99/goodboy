import type { Agent, SessionAttentionReason, SessionId } from '@goodboy/types';
import { unreadAgentsOf } from '../../store/slices/agents/unreadAgentsOf';
import { autoFailedRootsOf } from '../../store/slices/session-view/autoRoots/autoFailedRootsOf';
import { autoLimitRootsOf } from '../../store/slices/session-view/autoRoots/autoLimitRootsOf';
import { autoWaitRootsOf } from '../../store/slices/session-view/autoRoots/autoWaitRootsOf';
import { heldFirstRootsOf } from '../../store/slices/session-view/autoRoots/heldFirstRootsOf';
import { sessionById } from '../../store/slices/sessions/sessionIndex';
import { isTurnStatePermissionBlocked } from './agent-lifecycle';
import type { AttentionState } from './attentionState';

type Params = {
  readonly state: AttentionState;
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason;
};

type AgentsParams = {
  readonly agents: ReadonlyArray<Agent>;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

const lastAddedFirst = ({ agents }: AgentsParams): ReadonlyArray<Agent> =>
  [...agents].sort((left, right) => right.ordinal - left.ordinal);

export const attentionAgentsOf = ({ state, sessionId, reason }: Params): ReadonlyArray<Agent> => {
  const agents = state.sessionPhaseRuns[sessionId] ?? NO_AGENTS;
  const session = sessionById(state.sessions, sessionId);
  if (reason === 'unread-reply') {
    const isOpen = state.currentSessionId === sessionId;
    return unreadAgentsOf({
      agents,
      viewedAgentId: isOpen ? (state.selectedAgentId?.[sessionId] ?? null) : null,
    });
  }
  if (reason === 'needs-approval') {
    return lastAddedFirst({
      agents: agents.filter((agent) =>
        isTurnStatePermissionBlocked({ turnState: state.agentTurnState[agent.id] }),
      ),
    });
  }
  if (reason === 'slack-reply-waiting') {
    return lastAddedFirst({ agents }).slice(0, 1);
  }
  if (session === undefined) {
    return reason === 'agent-error'
      ? lastAddedFirst({ agents: agents.filter((agent) => agent.status === 'failed') })
      : NO_AGENTS;
  }
  if (reason === 'agent-error') {
    const roots = autoFailedRootsOf({ state, session, agents });
    return roots.length > 0
      ? roots
      : lastAddedFirst({ agents: agents.filter((agent) => agent.status === 'failed') });
  }
  if (reason === 'run-paused-at-limit') {
    return autoLimitRootsOf({ state, session, agents });
  }
  if (reason === 'auto-needs-you') {
    return heldFirstRootsOf({
      state,
      sessionId,
      roots: autoWaitRootsOf({ state, session, agents }),
    });
  }
  return NO_AGENTS;
};
