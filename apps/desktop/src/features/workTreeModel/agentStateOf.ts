import { runStateOf, type RunState } from '@goodboy/core/run-state';
import type { Agent, AgentStatus, OpenQuestion, TurnState } from '@goodboy/types';
import type { DotState } from '@goodboy/ui';
import { NAMES } from '../../shared/utils/names';
import { isAgentClosedByUser, isTurnStatePermissionBlocked } from '../session/agent-lifecycle';
import { describeAgentStatus } from '../session/agent-status';
import { DONE_ROW_STATE, resolveAgentRowState, type RowState } from './rowState';
import { NOT_FINISHED, rowStateNode, type RowNode } from './rowStateCopy';

export type AgentState = Readonly<{
  row: RowState;
  status: AgentStatus;
  word: string;
  node: RowNode;
  dot: DotState;
  isFinished: boolean;
  run: RunState;
}>;

type Params = {
  readonly agent: Agent;
  readonly turn: TurnState | null | undefined;
  readonly openQuestions: ReadonlyArray<OpenQuestion>;
  readonly isMissingArtifact?: boolean;
  readonly isEnded: boolean;
};

type StatusParams = {
  readonly agent: Agent;
  readonly turn: TurnState | null | undefined;
};

export const NEEDS_PERMISSION_WORD = 'Needs permission';

export const effectiveAgentStatusOf = ({ agent, turn }: StatusParams): AgentStatus =>
  turn?.kind === 'running' ? 'running' : agent.status;

type OldestParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const oldestOf = ({ questions }: OldestParams): OpenQuestion | null =>
  questions.reduce<OpenQuestion | null>(
    (first, question) =>
      first === null || question.createdAt < first.createdAt ? question : first,
    null,
  );

type RowParams = {
  readonly row: RowState;
  readonly turn: TurnState | null | undefined;
};

const NEEDS_PERMISSION_ROW: RowState = {
  phase: 'waiting',
  reason: { kind: 'needsApproval' },
  ask: null,
};

const withPermissionOf = ({ row, turn }: RowParams): RowState => {
  if (!isTurnStatePermissionBlocked({ turnState: turn })) {
    return row;
  }
  if (row.phase === 'closed' || row.phase === 'failed' || row.reason?.kind === 'question') {
    return row;
  }
  return NEEDS_PERMISSION_ROW;
};

type FaceParams = {
  readonly run: RunState;
  readonly row: RowState;
  readonly status: AgentStatus;
  readonly isClosed: boolean;
  readonly isBlockedStop: boolean;
};

const dotOf = ({ run, row, status, isClosed, isBlockedStop }: FaceParams): DotState => {
  switch (run) {
    case 'over':
      return status === 'skipped' || isBlockedStop || (isClosed && status !== 'completed')
        ? 'stopped'
        : 'done';
    case 'running':
      return 'running';
    case 'queued':
      return 'idle';
    case 'stopped':
      return 'stopped';
    case 'needsYou':
      return status === 'failed' && row.reason?.kind === 'failed' ? 'failed' : 'needsYou';
    default: {
      const unreachable: never = run;
      return unreachable;
    }
  }
};

const wordOf = ({ run, row, status, isClosed, isBlockedStop }: FaceParams): string => {
  if (isClosed) {
    return describeAgentStatus({ status }).label;
  }
  if (run === 'over' && status !== 'skipped') {
    return isBlockedStop ? NAMES.stopped : NAMES.done;
  }
  if (row.reason?.kind === 'question') {
    return NAMES.needsYou;
  }
  if (row.reason?.kind === 'needsApproval') {
    return NEEDS_PERMISSION_WORD;
  }
  if (run === 'stopped') {
    return row.reason?.kind === 'agentStopped' && row.reason.isCutStep === true
      ? NOT_FINISHED
      : NAMES.stopped;
  }
  return describeAgentStatus({ status }).label;
};

export const agentStateOf = ({
  agent,
  turn,
  openQuestions,
  isMissingArtifact = false,
  isEnded,
}: Params): AgentState => {
  const status = effectiveAgentStatusOf({ agent, turn });
  const liveAgent = status === agent.status ? agent : { ...agent, status };
  const isClosed = isAgentClosedByUser({ agent: liveAgent });
  const resolved = resolveAgentRowState({
    agent: liveAgent,
    isAsking: openQuestions.length > 0,
    question: oldestOf({ questions: openQuestions }),
    isMissingArtifact,
  });
  const asked = withPermissionOf({ row: resolved, turn });
  const run = runStateOf({
    status,
    isLive: turn?.kind === 'running',
    isAsking: asked.reason?.kind === 'question' || asked.reason?.kind === 'needsApproval',
    isClosed,
    isEnded,
    lead: null,
  });
  const isBlockedStop = !isClosed && status === 'stopped' && agent.stoppedBy === 'blocked';
  const isReplaced =
    run === 'over' &&
    !isClosed &&
    !isBlockedStop &&
    asked.phase !== 'done' &&
    asked.phase !== 'skipped';
  const row = isReplaced ? DONE_ROW_STATE : asked;
  return {
    row,
    status,
    word: wordOf({ run, row, status, isClosed, isBlockedStop }),
    node: rowStateNode({ state: row }),
    dot: dotOf({ run, row, status, isClosed, isBlockedStop }),
    isFinished: run === 'over',
    run,
  };
};
