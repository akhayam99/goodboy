import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import {
  InteractiveRow,
  OptionalTooltip,
  TruncatedText,
  cn,
  prefersReducedMotion,
} from '@goodboy/ui';
import { ObjectMenuArea } from '../../actions/ObjectMenuArea';
import { agentCardOf } from './agentCardOf';
import { agentRowLineOf } from './agentRowLineOf';
import { AgentsCardInset } from './AgentsCardInset';
import { agentRowStateOf } from './agentRowStateOf';
import { AgentsCardMark } from './AgentsCardMark';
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
  const modelLine = card.modelLine;
  const model =
    modelLine === null
      ? null
      : [modelLine.name, modelLine.effort]
          .filter((part) => part !== null && part !== '')
          .join(' · ');
  return (
    <div
      data-agents-row={delegation.id}
      data-state={state}
      className={cn('min-w-0', isEntering && isMoving ? 'motion-safe:animate-fade-in' : '')}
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
            <AgentsCardMark
              state={state}
              label={card.status.word}
              isSettling={isSettling && isMoving}
            />
            <OptionalTooltip content={model === null || model === '' ? undefined : model}>
              <span className="w-24 shrink-0 truncate text-muted-foreground">{card.roleLabel}</span>
            </OptionalTooltip>
            <TruncatedText
              isFocusable
              className="min-w-0 flex-1 truncate text-foreground"
              tooltip={line}
            >
              {line}
            </TruncatedText>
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
          </AgentsCardInset>
        </InteractiveRow>
      </ObjectMenuArea>
    </div>
  );
};
