import type { AgentId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import type { DelegationState } from '../../settledStatusOf';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly rootAgentId: AgentId;
  readonly status: DelegationState;
};

export type AgentRetry = Readonly<{
  isRetrying: boolean;
  run: () => void;
}>;

export const useAgentRetry = ({
  sessionId,
  agentId,
  rootAgentId,
  status,
}: Params): AgentRetry | null => {
  const isFailed = status === 'failed' || status === 'timedOut';
  const isBusyElsewhere = useAppStore(
    (state) =>
      isFailed &&
      [agentId, rootAgentId].some((id) => {
        const kind = state.agentTurnState[id]?.kind;
        return kind === 'running' || kind === 'starting';
      }),
  );
  const continueStoppedAgent = useAppStore((state) => state.continueStoppedAgent);
  const pending = usePendingAction({ sessionId });
  if (!isFailed || isBusyElsewhere) {
    return null;
  }
  return {
    isRetrying: pending.pendingKeys.has(agentId),
    run: () =>
      void pending.run({
        key: agentId,
        failureTitle: "Couldn't retry the agent",
        task: () => continueStoppedAgent({ sessionId, agentId }),
      }),
  };
};
