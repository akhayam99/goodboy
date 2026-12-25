import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { actTextOf } from '../../../../browser/lendWords';
import { selectIsLiveTabOnScreen } from '../../../../browser/selectIsLiveTabOnScreen';
import { THINKING_PHRASE } from '../../../../chat/utils/livePhraseOf';
import { agentLivePhraseOf } from '../../agentLivePhraseOf';

type Params = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly isRunning: boolean;
  readonly hasMoreWork: boolean;
};

export type AgentLive = Readonly<{
  phrase: string | null;
  helperCount: number;
  hiddenTabId: string | null;
}>;

export const useAgentLive = ({
  sessionId,
  delegation,
  isRunning,
  hasMoreWork,
}: Params): AgentLive => {
  const agentId = delegation.childAgentId;
  const tabId = browserAskOf({ request: delegation.request })?.tabId ?? null;
  const act = useAppStore((state) =>
    isRunning && tabId !== null && selectIsLiveTabOnScreen({ state, sessionId, tabId })
      ? (state.browserLends[sessionId]?.[tabId]?.lastAct ?? null)
      : null,
  );
  const hiddenTabId = useAppStore((state) =>
    isRunning &&
    tabId !== null &&
    state.browserLends[sessionId]?.[tabId] !== undefined &&
    !selectIsLiveTabOnScreen({ state, sessionId, tabId })
      ? tabId
      : null,
  );
  const phrase = useAppStore((state) =>
    isRunning
      ? agentLivePhraseOf({
          events: state.transcripts[agentId],
          tool: state.sessionLiveWork[sessionId]?.find((row) => row.agentId === agentId)?.tool,
        })
      : null,
  );
  const helperCount = useAppStore((state) =>
    isRunning
      ? (state.sessionPhaseRuns[sessionId] ?? []).filter(
          (agent) => agent.parentAgentId === agentId && agent.status === 'running',
        ).length
      : 0,
  );
  const shown = act === null ? phrase : actTextOf({ act });
  return {
    phrase: hasMoreWork && shown === THINKING_PHRASE ? null : shown,
    helperCount,
    hiddenTabId,
  };
};
