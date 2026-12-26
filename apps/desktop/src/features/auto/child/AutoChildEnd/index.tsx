import { useMemo } from 'react';
import { browserAskOf } from '@goodboy/core/auto';
import { Button } from '@goodboy/ui';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { useAppStore, useTranscript } from '../../../../store';
import { lastReplyOf } from '../../../session/lastReplyOf';
import { isAgentStopInDockOf } from '../../../chat/isAgentStopInDockOf';
import { TailLine } from '../../../live-state/TailLine';
import { autoChildLive } from '../../../live-state/adapters/autoChildLive';
import type { TailActionId, TailFacts } from '../../../live-state/tailFacts';
import { AgentPush } from '../../chat/AgentPush';
import { DelegationResult } from '../../chat/DelegationResult';
import { publishRowsOf } from '../../chat/publishRowsOf';
import { useBrowserStart } from '../../chat/hooks/useBrowserStart';
import { useChecksRerun } from '../../chat/useChecksRerun';
import { useDelegationDecision } from '../../chat/useDelegationDecision';
import type { DelegationDecision } from '../../delegationDecisionPort';
import type { DelegationCardModel } from '../../chat/delegationCardOf';
import { autoSettledStateOf } from '../../autoSettledStateOf';
import { isAgentStopDeliberate } from '../../isAgentStopDeliberate';
import { browserAskFactsOf } from './browserAskFactsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly leadAgentId: AgentId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly agent: Agent;
  readonly isReplaced: boolean;
  readonly isLeadActive: boolean;
};

type DecideParams = {
  readonly choice: DelegationDecision;
};

const RETURNED: TailFacts = {
  state: 'idle',
  phrase: 'Returned to the Lead',
  startedAt: null,
  actions: [],
};

export const AutoChildEnd = ({
  sessionId,
  leadAgentId,
  delegation,
  card,
  agent,
  isReplaced,
  isLeadActive,
}: Props) => {
  const turn = useAppStore((state) => state.agentTurnState[agent.id] ?? null);
  const cancelCurrentTurn = useAppStore((state) => state.cancelCurrentTurn);
  const { runningId, rerun } = useChecksRerun();
  const navigate = useAppStore((state) => state.navigate);
  const events = useTranscript(agent.id);
  const hasClosingReply = useMemo(() => lastReplyOf({ events }) !== null, [events]);
  const decision = useDelegationDecision();
  const browserAsk = useMemo(
    () =>
      delegation.state === 'awaiting_confirm'
        ? browserAskOf({ request: delegation.request })
        : null,
    [delegation.state, delegation.request],
  );
  const browserStart = useBrowserStart({
    sessionId,
    delegationId: delegation.id,
    ask: browserAsk,
  });
  if (turn?.kind === 'running' || turn?.kind === 'starting') {
    return null;
  }
  const live =
    browserAsk === null
      ? autoChildLive({
          delegation,
          isReplaced,
          isLeadActive,
          turn,
          agent,
          lastTool: null,
          project: null,
        })
      : browserAskFactsOf({ ask: browserAsk, model: browserStart });
  const handledState =
    delegation.outcome === null
      ? null
      : autoSettledStateOf({ outcome: delegation.outcome, isReplaced, isLeadActive });
  const isHandedOn =
    (delegation.outcome === 'blocked' && isReplaced) ||
    handledState === 'retried' ||
    handledState === 'leadHandling';
  const settled = live ?? (delegation.state === 'settled' && !isHandedOn ? RETURNED : null);
  const isStopInDock = isAgentStopInDockOf({ turn, status: agent.status });
  const facts =
    turn?.kind === 'blocked' ||
    isAgentStopDeliberate({ status: agent.status, outcome: delegation.outcome }) ||
    settled === null ||
    (isStopInDock && settled.state === 'working')
      ? null
      : settled.state === 'failed' || delegation.outcome === 'timed_out'
        ? { ...settled, actions: [] }
        : isStopInDock
          ? { ...settled, actions: settled.actions.filter((action) => action.id !== 'stopAgent') }
          : settled;
  const pushed = publishRowsOf({ delegations: [delegation] }).filter(
    (row) => row.line.state !== 'awaiting_confirm',
  );
  const decide = ({ choice }: DecideParams): void => {
    if (decision.busyId === delegation.id) {
      return;
    }
    void decision.decide({ delegationId: delegation.id, decision: choice });
  };
  const handlers: Partial<Record<TailActionId, () => void>> = {
    stopAgent: () => void cancelCurrentTurn(sessionId, agent.id, 'user'),
    confirmDelegation:
      browserAsk === null ? () => decide({ choice: 'confirm' }) : browserStart.start,
    declineDelegation: () =>
      browserAsk === null ? decide({ choice: 'decline' }) : void browserStart.decline(),
  };

  return (
    <div data-auto-child-end="" className="flex min-w-0 flex-col gap-3">
      {card.result === null ? null : (
        <DelegationResult
          result={card.result}
          hasClosingReply={hasClosingReply}
          isRerunningChecks={runningId === delegation.id}
          onRerunChecks={() => void rerun({ delegationId: delegation.id, sessionId })}
        />
      )}
      {pushed.length === 0 ? null : <AgentPush sessionId={sessionId} rows={pushed} />}
      {facts === RETURNED ? (
        <div>
          <Button
            variant="quiet"
            size="xs"
            className="px-0"
            onClick={() => navigate({ to: { at: 'agent', sessionId, agentId: leadAgentId } })}
          >
            Back to the Lead
          </Button>
        </div>
      ) : null}
      {facts === null || facts === RETURNED ? null : (
        <div role="status" aria-live="polite">
          <TailLine facts={facts} onAction={(id) => handlers[id]?.()} />
        </div>
      )}
    </div>
  );
};
