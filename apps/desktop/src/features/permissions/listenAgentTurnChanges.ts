import { listenDataChanged } from '../../shared/lib/dataChanged';
import { useAppStore } from '../../store';

export const listenAgentTurnChanges = (): Promise<() => void> =>
  listenDataChanged({
    onChange: ({ kind, sessionId, agentId }) => {
      const state = useAppStore.getState();
      if (kind === 'browser-step' && state.browserSteps[agentId] !== undefined) {
        void state.loadBrowserSteps({ sessionId, agentId });
        return;
      }
      if (kind !== 'agent-turn') {
        return;
      }
      if (state.sessionPhaseRuns[sessionId] !== undefined) {
        void state.refreshRunState({ sessionId });
      }
      void state
        .refreshAgentAsks({ sessionId, agentId })
        .then(() => state.drainAgentQueue({ sessionId, agentId }));
    },
  });
