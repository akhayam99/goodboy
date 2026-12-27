import { ICON_SIZE } from '@goodboy/ui';
import { AgentRowNode, type AgentNodeSize } from '../../../../auto/chat/AgentRowNode';
import type { AgentRowState } from '../../../../auto/chat/agentRowStateOf';
import type { RunGraphRow, RunGraphStateKey } from '../../../../auto/graph/runGraphTypes';
import { agentKindPalette } from '../../../agent-kind';
import { rowKindOf } from './rowKindOf';
import { rowToneOf } from './rowToneOf';

type Props = {
  readonly row: Pick<
    RunGraphRow,
    'role' | 'stateKey' | 'isSettled' | 'outcome' | 'closedAs' | 'story'
  >;
  readonly size: AgentNodeSize;
};

const NODE_STATE: Readonly<Record<RunGraphStateKey, AgentRowState>> = {
  done: 'done',
  failed: 'failed',
  timed_out: 'failed',
  refused: 'failed',
  needs_you: 'needsYou',
  needs_approval: 'needsYou',
  blocked: 'needsYou',
  running: 'running',
  queued: 'queued',
  stopped: 'stopped',
  skipped: 'stopped',
};

export const RunRowMark = ({ row, size }: Props) => {
  const Glyph = agentKindPalette({ kind: rowKindOf({ role: row.role }) }).icon;
  const isRunning = row.stateKey === 'running';
  const ring =
    row.stateKey === 'queued'
      ? null
      : { fraction: isRunning ? null : 1, isIndeterminate: isRunning, tone: rowToneOf({ row }) };
  return (
    <AgentRowNode state={NODE_STATE[row.stateKey]} ring={ring} size={size}>
      <Glyph size={size === 'small' ? ICON_SIZE.mark : ICON_SIZE.row} aria-hidden />
    </AgentRowNode>
  );
};
