import { useContext } from 'react';
import type { EstimateKey } from '@goodboy/core/estimates';
import type { AutoDelegation } from '@goodboy/db';
import type { AgentId, SessionId } from '@goodboy/types';
import { ICON_SIZE, InteractiveRow, cn } from '@goodboy/ui';
import { AutoArtifactRow } from '../AutoArtifactRow';
import type { ArtifactLinkModel } from '../artifactLinksOf';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { agentKindPalette } from '../../../session/agent-kind';
import { agentCardOf } from '../agentCardOf';
import { agentRowStateOf } from '../agentRowStateOf';
import { agentStateWordToneOf } from '../agentStateWordToneOf';
import { AgentsCardLinkContext } from '../AgentsCardLinkContext';
import { AgentsCardModel } from '../AgentsCardModel';
import type { DelegationCardModel } from '../delegationCardOf';
import { DelegationClock } from '../DelegationClock';
import { plainTextOf } from '../plainTextOf';
import { shortPathsOf } from '../shortPathsOf';
import { TraceFrame } from './TraceFrame';
import { TraceNode } from './TraceNode';
import type { TraceRailPosition } from './traceTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly name: string;
  readonly revision: string | null;
  readonly position: TraceRailPosition;
  readonly isNotOk: boolean;
  readonly waitText: string;
  readonly estimateKey: EstimateKey | null;
  readonly artifacts: ReadonlyArray<ArtifactLinkModel>;
  readonly onOpen: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const TraceRow = ({
  sessionId,
  delegation,
  card,
  name,
  revision,
  position,
  isNotOk,
  waitText,
  estimateKey,
  artifacts,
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
  const fact =
    state === 'done' || state === 'failed' || state === 'needsYou' || state === 'stopped'
      ? plainTextOf({ text: lines.said ?? lines.needs })
      : null;
  const Icon = agentKindPalette({ kind: card.role }).icon;
  return (
    <TraceFrame
      position={position}
      isDone={state === 'done'}
      mark={
        <TraceNode state={state}>
          <Icon size={ICON_SIZE.row} aria-hidden />
        </TraceNode>
      }
      dataAttributes={{ 'data-trace-row': delegation.id }}
    >
      <div
        data-agents-row={delegation.id}
        data-state={state}
        data-linked={linkedId === delegation.id}
        onMouseEnter={() => link({ id: delegation.id })}
        onMouseLeave={() => link({ id: null })}
        onFocus={() => link({ id: delegation.id })}
        onBlur={() => link({ id: null })}
        className="min-w-0 rounded-lg data-[linked=true]:bg-hover"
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
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex min-w-0 items-baseline gap-tight">
                <span className="shrink-0 text-ui text-strong text-foreground">
                  {card.roleLabel}
                </span>
                <AgentsCardModel
                  agentId={card.childAgentId}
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
              </span>
              <span
                className={cn(
                  'min-w-0 break-words text-ui',
                  state === 'queued' ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {shortPathsOf({ text: name })}
              </span>
              {fact === null ? null : (
                <span
                  data-trace-fact=""
                  className="line-clamp-2 min-w-0 break-words text-meta text-muted-foreground"
                >
                  {shortPathsOf({ text: fact })}
                </span>
              )}
            </span>
          </InteractiveRow>
        </ObjectMenuArea>
      </div>
      {artifacts.length === 0 ? null : (
        <ul aria-label="Artifacts" className="flex min-w-0 flex-col gap-1">
          {artifacts.map((link) => (
            <li key={link.artifactId} className="min-w-0">
              <AutoArtifactRow link={link} isLeadHidden={fact !== null} onOpen={onOpenArtifact} />
            </li>
          ))}
        </ul>
      )}
    </TraceFrame>
  );
};
