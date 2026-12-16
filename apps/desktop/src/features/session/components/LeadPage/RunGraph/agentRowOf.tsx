import type { AutoArtifactLedgerRow } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import type { SpineLaneTone, SpineRowData } from '@goodboy/ui/run-spine';
import { DelegationClock } from '../../../../auto/chat/DelegationClock';
import type { AgentEvent } from '../../../../auto/graph/agentEventTypes';
import type { RunGraph, RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { agentKindPalette } from '../../../agent-kind';
import { AgentStory } from './AgentStory';
import { RunGraphAnswer } from './RunGraphAnswer';
import { RunGraphProviderMark } from './RunGraphProviderMark';
import { rowKindOf } from './rowKindOf';
import { rowModelOf } from './rowModelOf';
import { spineStateOf } from './spineStateOf';

type ShowParams = {
  readonly rowKey: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly row: RunGraphRow;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<AgentEvent>;
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
  readonly laneTone: SpineLaneTone | undefined;
  readonly onShowRow: (params: ShowParams) => void;
};

export const agentRowOf = ({
  sessionId,
  row,
  graph,
  events,
  artifacts,
  laneTone,
  onShowRow,
}: Params): SpineRowData => {
  const kind = rowKindOf({ role: row.role });
  const palette = agentKindPalette({ kind });
  const Glyph = palette.icon;
  const model = rowModelOf({ provider: row.story.provider, model: row.story.model });
  const agentId = row.agentId;
  const isLane = row.depth > 0;
  return {
    id: row.key,
    lane: isLane ? 1 : 0,
    parentId: isLane ? row.parentKey : null,
    state: spineStateOf({ key: row.stateKey }),
    isSettled: row.isSettled,
    ...(isLane && laneTone !== undefined ? { laneTone } : {}),
    number: row.number,
    stateWord: row.stateWord,
    title: row.title,
    model: model.label,
    time:
      agentId === null || row.stateKey === 'queued' ? null : (
        <DelegationClock agentId={agentId} isLive={row.stateKey === 'running'} />
      ),
    glyph: <Glyph size={ICON_SIZE.control} weight="bold" aria-hidden className={palette.fg} />,
    provider: row.kind === 'refusal' ? null : <RunGraphProviderMark provider={model.providerId} />,
    action:
      agentId !== null && row.stateKey === 'needs_you' ? (
        <RunGraphAnswer sessionId={sessionId} agentId={agentId} />
      ) : null,
    story: (
      <AgentStory
        sessionId={sessionId}
        row={row}
        graph={graph}
        events={events}
        artifacts={artifacts}
        onShowRow={onShowRow}
      />
    ),
  };
};
