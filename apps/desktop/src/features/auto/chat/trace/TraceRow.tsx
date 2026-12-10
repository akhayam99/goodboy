import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { InteractiveRow, TruncatedText, cn } from '@goodboy/ui';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { agentCardOf } from '../agentCardOf';
import { agentRowLineOf } from '../agentRowLineOf';
import { agentRowStateOf } from '../agentRowStateOf';
import { AgentsCardLinkContext } from '../AgentsCardLinkContext';
import { AgentsCardModel } from '../AgentsCardModel';
import { AgentsCardRoleMark } from '../AgentsCardRoleMark';
import type { DelegationCardModel } from '../delegationCardOf';
import { DelegationClock } from '../DelegationClock';
import { shortPathsOf } from '../shortPathsOf';
import { TraceGridRow } from './TraceGridRow';
import { TraceNodeMark } from './TraceNodeMark';
import { TraceStateWord } from './TraceStateWord';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly revision: string | null;
  readonly stepLabel: string;
  readonly estimateKey: EstimateKey | null;
  readonly costText: string | null;
  readonly onOpen: (agentId: AgentId) => void;
};

export const TraceRow = ({
  sessionId,
  delegation,
  card,
  name,
  revision,
  stepLabel,
  estimateKey,
  costText,
  onOpen,
}: Props) => {
  const lines = agentCardOf({ card });
  const state = agentRowStateOf({ card });
  const line = agentRowLineOf({ card, lines, state, name });
  const { linkedId, link } = useContext(AgentsCardLinkContext);
  const word = revision ?? card.status.word;
  return (
    <div
      data-agents-row={delegation.id}
      data-state={state}
      data-linked={linkedId === delegation.id}
      onMouseEnter={() => link({ id: delegation.id })}
      onMouseLeave={() => link({ id: null })}
      onFocus={() => link({ id: delegation.id })}
      onBlur={() => link({ id: null })}
      className={cn('min-w-0 rounded-lg data-[linked=true]:bg-hover')}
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
          <TraceGridRow
            cells={{
              mark: <TraceNodeMark state={state} label={card.status.word} />,
              step: <span data-agents-step="">{stepLabel}</span>,
              role: (
                <>
                  <AgentsCardRoleMark role={card.role} />
                  <span className="min-w-0 truncate">{card.roleLabel}</span>
                </>
              ),
              line: (
                <TruncatedText isFocusable className="block text-ui text-foreground" tooltip={line}>
                  {shortPathsOf({ text: line })}
                </TruncatedText>
              ),
              model: (
                <AgentsCardModel agentId={card.childAgentId} card={card} className="block w-full" />
              ),
              time: (
                <DelegationClock
                  agentId={card.childAgentId}
                  isLive={card.status.isLive}
                  estimateKey={estimateKey}
                />
              ),
              cost: <span data-agents-cost="">{costText}</span>,
              state: <TraceStateWord state={state} label={word} />,
            }}
          />
        </InteractiveRow>
      </ObjectMenuArea>
    </div>
  );
};
