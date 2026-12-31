import { useCallback, useMemo, useState } from 'react';
import type { Agent, SessionId } from '@goodboy/types';
import { useEndedRunIds } from '../../../../../shared/hooks/useEndedRunIds';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import type { ConversationDecision } from '../../../../decisions/conversationDecision';
import { autoTreeWordOf } from '../../../autoTreeWordOf';
import type { AutoTreeActions } from '../../../chat/useAutoTreeActions';
import { leadDecisionNodeOf } from '../../leadDecisionNodeOf';
import { placedBeforeOf } from '../../placedBeforeOf';
import { leadDecisionsOf } from '../../leadDecisionsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView | null;
  readonly rootAgent: Agent;
  readonly actions: AutoTreeActions;
};

type UntoldParams = {
  readonly delegationId: string;
  readonly content: string | null;
};

const NO_DECISIONS: ReadonlyArray<ConversationDecision> = [];

export const useLeadDecisions = ({
  sessionId,
  view,
  rootAgent,
  actions,
}: Params): ReadonlyArray<ConversationDecision> => {
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const rootTurn = useAppStore((state) => state.agentTurnState[rootAgent.id] ?? null);
  const endedAgentIds = useEndedRunIds({ sessionId });
  const isEnded = endedAgentIds.has(rootAgent.id);
  const [untold, setUntold] = useState<Readonly<Record<string, string>>>({});
  const onUntold = useCallback(
    ({ delegationId, content }: UntoldParams) =>
      setUntold((current) => {
        const rest = Object.fromEntries(
          Object.entries(current).filter(([id]) => id !== delegationId),
        );
        return content === null ? rest : { ...rest, [delegationId]: content };
      }),
    [],
  );
  return useMemo(() => {
    if (view === null) {
      return NO_DECISIONS;
    }
    const isWaitingForYou =
      autoTreeWordOf({ view, rootTurn, isEnded, isRunAsking: false }).lead.stop === 'waitsForYou';
    return leadDecisionsOf({ view, agents, untold, rootTurn, rootAgent, isWaitingForYou }).map(
      (decision) => ({
        id: decision.id,
        askedAtMs: decision.askedAtMs,
        beforeMs: placedBeforeOf({
          view,
          delegationId: decision.ownerId ?? null,
          askedAtMs: decision.askedAtMs,
        }),
        isBlocking: decision.isBlocking,
        isRetry: decision.kind === 'breaker' || (decision.kind === 'blocked' && decision.canRetry),
        isAgentAsk: decision.kind === 'grant',
        node: leadDecisionNodeOf({
          decision,
          sessionId,
          view,
          rootAgent,
          actions,
          untold,
          onUntold,
        }),
      }),
    );
  }, [view, agents, untold, rootTurn, rootAgent, isEnded, sessionId, actions, onUntold]);
};
