import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { useEndedRunIds } from '../../../../shared/hooks/useEndedRunIds';
import { autoTreeWordOf, type AutoTreeWord } from '../../../auto/autoTreeWordOf';
import { isRunAskingOf } from '../../../auto/isRunAskingOf';

type Params = {
  readonly sessionId: SessionId;
  readonly rootAgentId: AgentId;
  readonly view: AutoTreeView | undefined;
};

export const useLeadWord = ({ sessionId, rootAgentId, view }: Params): AutoTreeWord | null => {
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgentId] ?? null);
  const isRunAsking = useAppStore(
    (state) =>
      view !== undefined &&
      isRunAskingOf({
        view,
        turnOf: ({ agentId }) => state.agentTurnState[agentId],
        questions: state.sessionOpenQuestions?.[sessionId] ?? EMPTY_ARRAY,
      }),
  );
  const endedAgentIds = useEndedRunIds({ sessionId });
  return view === undefined
    ? null
    : autoTreeWordOf({
        view,
        rootTurn,
        isEnded: endedAgentIds.has(rootAgentId),
        isRunAsking,
      });
};
