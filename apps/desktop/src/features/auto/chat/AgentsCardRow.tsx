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
          <AgentsCardInset className="flex items-start gap-2 py-2 text-meta">
            <AgentsCardRoleMark role={card.role} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-tight">
                <span className="shrink-0 truncate text-muted-foreground">{card.roleLabel}</span>
                <AgentsCardModel
                  agentId={card.childAgentId}
                  card={card}
                  className="w-auto min-w-0 text-faint-foreground"
                />
                {revision === null ? null : (
                  <span className="shrink-0 text-muted-foreground">{revision}</span>
                )}
                <span className="flex-1" />
                <span className="flex shrink-0 justify-end">
                  <DelegationClock
                    agentId={card.childAgentId}
                    isLive={card.status.isLive}
                    estimateKey={estimateKey}
                  />
                </span>
                <span
                  data-agents-cost=""
                  className="shrink-0 text-right text-meta tabular-nums text-faint-foreground"
                >
                  {costText}
                </span>
                <AgentsCardState
                  state={state}
                  label={card.status.word}
                  isSettling={isSettling && isMoving}
                />
              </div>
              <TruncatedText
                isFocusable
                className="min-w-0 truncate text-ui text-foreground"
                tooltip={line}
              >
                {line}
              </TruncatedText>
            </div>
          </AgentsCardInset>
        </InteractiveRow>
      </ObjectMenuArea>
    </div>
  );
};
