import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { ICON_SIZE, InteractiveRow, TruncatedText, cn, prefersReducedMotion } from '@goodboy/ui';
import { AgentBrowserLine } from './AgentBrowserLine';
import { AutoArtifactRow } from './AutoArtifactRow';
import type { ArtifactLinkModel } from './artifactLinksOf';
import { ObjectMenuArea } from '../../actions/ObjectMenuArea';
import { agentKindPalette } from '../../session/agent-kind';
import { WorkTimeContext } from '../../workTreeModel/workTimeSource';
import { addressLabelOf } from '../graph/addressLabelOf';
import { agentCardOf } from './agentCardOf';
import { agentRingOf } from './agentRingOf';
import { displayPlacesOf } from '../displayPlacesOf';
import { agentRowFactLinesOf } from './agentRowFactLinesOf';
import { agentRowFactOf } from './agentRowFactOf';
import { agentRowStateOf } from './agentRowStateOf';
import { agentRunFractionOf } from './agentRunFractionOf';
import { agentStateWordToneOf } from './agentStateWordToneOf';
import { AgentRowFrame } from './AgentRowFrame';
import { AgentRowNode } from './AgentRowNode';
import { AgentsCardLinkContext } from './AgentsCardLinkContext';
import { AgentsCardModel } from './AgentsCardModel';
import type { DelegationCardModel } from './delegationCardOf';
import { DelegationClock } from './DelegationClock';
import { shortPathsOf } from './shortPathsOf';
import type { TraceRailPosition } from './trace/traceTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly number?: string | null;
  readonly revision: string | null;
  readonly position: TraceRailPosition;
  readonly isNotOk: boolean;
  readonly handoff?: string | null;
  readonly waitText: string;
  readonly estimateKey: EstimateKey | null;
  readonly artifacts: ReadonlyArray<ArtifactLinkModel>;
  readonly costText?: string | null;
  readonly isEntering?: boolean;
  readonly isSettling?: boolean;
  readonly onOpen: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const AgentRow = ({
  sessionId,
  delegation,
  card,
  name,
  number = null,
  revision,
  position,
  isNotOk,
  handoff = null,
  waitText,
  estimateKey,
  artifacts,
  costText = null,
  isEntering = false,
  isSettling = false,
  onOpen,
  onOpenArtifact,
}: Props) => {
  const lines = agentCardOf({ card });
  const rowState = agentRowStateOf({ card });
  const state = rowState === 'done' && isNotOk ? 'failed' : rowState;
  const { linkedId, link } = useContext(AgentsCardLinkContext);
  const word =
    state === 'queued'
      ? waitText
      : (revision ?? (state !== rowState ? 'Not ok' : card.status.word));
  const places = displayPlacesOf({ delegations: [delegation] });
  const fact = agentRowFactOf({ card, lines, state, places, handoff });
  const appFacts = agentRowFactLinesOf({ delegation, state });
  const title = shortPathsOf({ text: name });
  const isMoving = !prefersReducedMotion();
  const source = useContext(WorkTimeContext);
  const ring = agentRingOf({
    state,
    fraction:
      state === 'running'
        ? agentRunFractionOf({ agentId: card.childAgentId, estimateKey, source })
        : null,
  });
  const Icon = agentKindPalette({ kind: card.role }).icon;
  return (
    <AgentRowFrame
      position={position}
      isDone={state === 'done'}
      mark={
        <AgentRowNode state={state} ring={ring} isSettling={isSettling && isMoving}>
          <Icon size={ICON_SIZE.row} aria-hidden />
        </AgentRowNode>
      }
      dataAttributes={{ 'data-agent-frame': delegation.id }}
      surface={({ content }) => (
        <div
          data-agents-row={delegation.id}
          data-agent-card={card.childAgentId}
          data-state={state}
          data-linked={linkedId === delegation.id}
          onMouseEnter={() => link({ id: delegation.id })}
          onMouseLeave={() => link({ id: null })}
          onFocus={() => link({ id: delegation.id })}
          onBlur={() => link({ id: null })}
          className={cn(
            'group/agent min-w-0',
            isEntering && isMoving ? 'motion-safe:animate-fade-in' : '',
          )}
        >
          <ObjectMenuArea
            target={{ kind: 'agent', sessionId, agentId: card.childAgentId }}
            anchorKey={`auto-child:${delegation.id}`}
          >
            <InteractiveRow
              label={`Open ${number === null ? '' : `${addressLabelOf({ noun: card.roleLabel, number })}, `}${name}, ${lines.verdict?.word ?? card.status.word}`}
              isSelected={false}
              onOpen={() => onOpen(card.childAgentId)}
              radius="lg"
              frameClassName="group-data-[linked=true]/agent:bg-hover"
            >
              {content}
            </InteractiveRow>
          </ObjectMenuArea>
        </div>
      )}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="flex min-w-0 items-baseline gap-tight">
          <span className="shrink-0 text-ui text-strong text-foreground">
            {addressLabelOf({ noun: card.roleLabel, number })}
          </span>
          <AgentsCardModel
            sessionId={sessionId}
            card={card}
            className="min-w-0 flex-1 truncate text-meta text-faint-foreground"
          />
          <span
            aria-hidden
            data-agents-state={state}
            className={cn(
              'flex shrink-0 items-baseline gap-1 text-meta',
              agentStateWordToneOf({ state }),
            )}
          >
            {word}
            <DelegationClock
              agentId={card.childAgentId}
              isLive={card.status.isLive}
              estimateKey={estimateKey}
            />
          </span>
          {costText === null || costText === '' ? null : (
            <span
              data-agents-cost=""
              className="shrink-0 text-meta tabular-nums text-faint-foreground"
            >
              {costText}
            </span>
          )}
        </span>
        <TruncatedText
          isFocusable
          tooltip={title}
          className={cn(
            'min-w-0 truncate text-ui',
            state === 'queued' ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {title}
        </TruncatedText>
        {appFacts.length === 0 ? null : (
          <span className="flex min-w-0 flex-col">
            {appFacts.map((line) => (
              <span
                key={line}
                data-agent-app-fact=""
                className="min-w-0 break-words text-meta text-faint-foreground"
              >
                {line}
              </span>
            ))}
          </span>
        )}
        {fact === null ? null : (
          <span
            data-agent-fact=""
            className="line-clamp-2 min-w-0 break-words text-meta text-muted-foreground"
          >
            {shortPathsOf({ text: fact })}
          </span>
        )}
      </span>
      {state === 'running' ? (
        <AgentBrowserLine sessionId={sessionId} delegation={delegation} />
      ) : null}
      {artifacts.length === 0 ? null : (
        <ul aria-label="Artifacts" className="flex min-w-0 flex-col gap-1">
          {artifacts.map((link) => (
            <li key={link.artifactId} className="min-w-0">
              <AutoArtifactRow link={link} isLeadHidden={fact !== null} onOpen={onOpenArtifact} />
            </li>
          ))}
        </ul>
      )}
    </AgentRowFrame>
  );
};
