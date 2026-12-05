import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { InteractiveRow, TruncatedText, cn, tintClasses } from '@goodboy/ui';
import { AttributionLine } from '../../../shared/components/AttributionLine';
import { AgentKindChip } from '../../../shared/components/AgentKindChip';
import { ObjectMenuArea } from '../../actions/ObjectMenuArea';
import { delegationMountIdOf } from '../delegationMountIdOf';
import { AgentCardLinks } from './AgentCardLinks';
import { agentCardOf } from './agentCardOf';
import { AgentCardVerdict } from './AgentCardVerdict';
import { autoChildCardFactsOf } from './autoChildCardFactsOf';
import type { DelegationCardModel } from './delegationCardOf';
import { DelegationClock } from './DelegationClock';
import { useAgentLiveLine } from './hooks/useAgentLiveLine';
import { useChildAttribution } from './hooks/useChildAttribution';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly revision: string | null;
  readonly stepLabel?: string | null;
  readonly isTinted?: boolean;
  readonly onOpen: (agentId: AgentId) => void;
};

export const AutoChildCard = ({
  sessionId,
  delegation,
  card,
  name,
  revision,
  stepLabel = null,
  isTinted = false,
  onOpen,
}: Props) => {
  const facts = autoChildCardFactsOf({ card });
  const lines = agentCardOf({ card });
  const attribution = useChildAttribution({ sessionId, card });
  const isRunning = card.status.state === 'running';
  const liveLine = useAgentLiveLine({ agentId: card.childAgentId, isRunning });
  const links = (
    <AgentCardLinks
      sessionId={sessionId}
      agentId={card.childAgentId}
      mountId={delegationMountIdOf({ delegation })}
      changedPaths={lines.changedPaths}
      onOpen={onOpen}
    />
  );
  return (
    <div data-auto-child-card={delegation.id} data-state={card.status.word} className="min-w-0">
      <ObjectMenuArea
        target={{ kind: 'agent', sessionId, agentId: card.childAgentId }}
        anchorKey={`auto-child:${delegation.id}`}
      >
        <InteractiveRow
          label={`Open ${name}, ${lines.verdict?.word ?? facts.word}`}
          isSelected={false}
          onOpen={() => onOpen(card.childAgentId)}
          radius="lg"
          frameClassName={isTinted ? tintClasses('info').bgSoft : 'bg-elevated'}
          className="flex min-w-0 flex-col gap-1 px-3 py-1 text-meta"
        >
          <span className="flex min-w-0 items-center gap-2">
            {stepLabel === null || stepLabel === '' ? null : (
              <span className="shrink-0 tabular-nums text-faint-foreground">{stepLabel}</span>
            )}
            <AgentKindChip kind={card.role} density="glyph" />
            <span className="shrink-0 text-muted-foreground">{card.roleLabel}</span>
            <TruncatedText
              isFocusable
              className="min-w-0 flex-1 truncate text-foreground"
              tooltip={card.task ?? name}
            >
              {name}
            </TruncatedText>
            {revision === null ? null : (
              <span className="shrink-0 text-muted-foreground">{revision}</span>
            )}
            {lines.verdict === null ? (
              <span className={cn('shrink-0', tintClasses(facts.tone).text)}>{facts.word}</span>
            ) : (
              <AgentCardVerdict verdict={lines.verdict} />
            )}
            <span className="flex shrink-0 items-center justify-end gap-2">
              {attribution === null ? null : (
                <AttributionLine
                  provider={attribution.provider}
                  label={attribution.label}
                  hover={attribution.hover}
                />
              )}
              <DelegationClock agentId={card.childAgentId} isLive={card.status.isLive} />
            </span>
          </span>
          {isRunning ? (
            <span className="flex min-w-0 items-center gap-2">
              <TruncatedText className="min-w-0 flex-1 text-meta text-muted-foreground">
                {liveLine ?? 'Starting'}
              </TruncatedText>
              {links}
            </span>
          ) : null}
          {lines.said === null ? null : (
            <TruncatedText className="w-full min-w-0 text-meta text-muted-foreground">
              {lines.said}
            </TruncatedText>
          )}
          {lines.needs === null ? null : (
            <span className="flex min-w-0 items-baseline gap-1">
              <span className="shrink-0 text-faint-foreground">needs</span>
              <TruncatedText className="min-w-0 flex-1 text-meta text-muted-foreground">
                {lines.needs}
              </TruncatedText>
            </span>
          )}
          {card.result === null ? null : (
            <span className="flex min-w-0 items-center gap-2 text-faint-foreground">
              {lines.changedText === null ? null : (
                <span className="shrink-0">{lines.changedText}</span>
              )}
              {lines.checksText === null ? null : (
                <TruncatedText className="min-w-0 text-meta text-faint-foreground">
                  {lines.checksText}
                </TruncatedText>
              )}
              <span className="flex-1" />
              {links}
            </span>
          )}
        </InteractiveRow>
      </ObjectMenuArea>
    </div>
  );
};
