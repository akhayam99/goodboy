import type { AgentId, SessionId } from '@goodboy/types';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../../store';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly isInBrowser: boolean;
};

export type BrowserStop = Readonly<{
  isStopping: boolean;
  run: () => void;
}>;

export const useBrowserStop = ({ sessionId, agentId, isInBrowser }: Params): BrowserStop | null => {
  const canStop = useAppStore(
    (state) => isInBrowser && state.agentTurnState[agentId]?.kind === 'running',
  );
  const cancelCurrentTurn = useAppStore((state) => state.cancelCurrentTurn);
  const pending = usePendingAction({ sessionId });
  if (!canStop) {
    return null;
  }
  return {
    isStopping: pending.pendingKeys.has(agentId),
    run: () =>
      void pending.run({
        key: agentId,
        failureTitle: "Couldn't stop the agent",
        task: () => cancelCurrentTurn(sessionId, agentId, 'user'),
      }),
  };
};
