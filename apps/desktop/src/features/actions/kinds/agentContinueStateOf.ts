import type { Agent, AgentStatus, ProviderId, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import { isRunReadOnlyIn } from '../../workflows/isRunReadOnlyIn';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly agent: Agent;
  readonly status: AgentStatus;
  readonly provider: ProviderId;
  readonly isTurnLive: boolean;
};

export type AgentContinueState = 'none' | 'ready' | 'signed-out';

export const agentContinueStateOf = ({
  state,
  sessionId,
  agent,
  status,
  provider,
  isTurnLive,
}: Params): AgentContinueState => {
  const isHalted = status === 'stopped' || status === 'failed';
  if (!isHalted || isTurnLive || agent.doneAt != null) {
    return 'none';
  }
  const isHeldByLead = (state.autoTreeViews[sessionId] ?? []).some((view) =>
    view.delegations.some((delegation) => delegation.childAgentId === agent.id),
  );
  if (isHeldByLead || isRunReadOnlyIn({ sessions: state.sessions, sessionId, agent })) {
    return 'none';
  }
  return state.authResults?.[provider]?.state === 'disconnected' ? 'signed-out' : 'ready';
};
