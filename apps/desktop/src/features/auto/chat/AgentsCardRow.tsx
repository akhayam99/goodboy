import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { InteractiveRow, TruncatedText, cn, prefersReducedMotion } from '@goodboy/ui';
import { ObjectMenuArea } from '../../actions/ObjectMenuArea';
import { agentCardOf } from './agentCardOf';
import { agentRowLineOf } from './agentRowLineOf';
import { AgentsCardInset } from './AgentsCardInset';
import { AgentsCardLinkContext } from './AgentsCardLinkContext';
import { AgentsCardModel } from './AgentsCardModel';
import { AgentsCardRoleMark } from './AgentsCardRoleMark';
import { AgentsCardState } from './AgentsCardState';
import { agentRowStateOf } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';
import { DelegationClock } from './DelegationClock';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly revision: string | null;
  readonly stepLabel?: string | null;
  readonly estimateKey: EstimateKey | null;
  readonly costText: string | null;
  readonly isEntering: boolean;
  readonly isSettling: boolean;
  readonly onOpen: (agentId: AgentId) => void;
};

export const AgentsCardRow = ({
  sessionId,
  delegation,
  card,
  name,
  revision,
  stepLabel = null,
  estimateKey,
  costText,
  isEntering,
  isSettling,
  onOpen,
}: Props) => {
  const lines = agentCardOf({ card });
  const state = agentRowStateOf({ card });
  const line = agentRowLineOf({ card, lines, state, name });
  const isMoving = !prefersReducedMotion();
  const { linkedId, link } = useContext(AgentsCardLinkContext);
  return (
    <div
      data-agents-row={delegation.id}
      data-state={state}
      data-linked={linkedId === delegation.id}
      onMouseEnter={() => link({ id: delegation.id })}
      onMouseLeave={() => link({ id: null })}
      onFocus={() => link({ id: delegation.id })}
      onBlur={() => link({ id: null })}
      className={cn(
        'min-w-0 rounded-lg data-[linked=true]:bg-hover',
        isEntering && isMoving ? 'motion-safe:animate-fade-in' : '',
      )}
    >
      <ObjectMenuArea
        target={{ kind: 'agent', sessionId, agentId: card.childAgentId }}
        anchorKey={`auto-child:${delegation.id}`}
      >
        <InteractiveRow
          label={`Open ${name}, ${lines.verdict?.word ?? card.status.word}`}
          isSelected={false}
          onOpen={() => onOpen(card.childAgentId)}
          radius="lg"
        >
          <AgentsCardInset className="flex items-center gap-2 py-2 text-meta">
            {stepLabel === null || stepLabel === '' ? null : (
              <span data-agents-step="" className="shrink-0 tabular-nums text-faint-foreground">
                {stepLabel}
              </span>
            )}
            <AgentsCardRoleMark role={card.role} />
            <span className="w-20 shrink-0 truncate text-muted-foreground">{card.roleLabel}</span>
            <TruncatedText
              isFocusable
              className="min-w-0 flex-1 truncate text-foreground"
              tooltip={line}
            >
              {line}
            </TruncatedText>
            <AgentsCardModel agentId={card.childAgentId} card={card} />
            {revision === null ? null : (
              <span className="shrink-0 text-muted-foreground">{revision}</span>
            )}
            <span className="flex w-28 shrink-0 justify-end">
              <DelegationClock
                agentId={card.childAgentId}
                isLive={card.status.isLive}
                estimateKey={estimateKey}
              />
            </span>
            <span
              data-agents-cost=""
              className="w-12 shrink-0 text-right text-meta tabular-nums text-faint-foreground"
            >
              {costText}
            </span>
            <AgentsCardState
              state={state}
              label={card.status.word}
              isSettling={isSettling && isMoving}
            />
          </AgentsCardInset>
        </InteractiveRow>
      </ObjectMenuArea>
    </div>
  );
};
