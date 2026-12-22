import type { RunState } from '@goodboy/core/run-state';
import { brandId, type AgentId } from '@goodboy/types';
import type { SessionRun } from '../sessionRunsOf';
import type { WorkBranch } from '../workBranchesOf';

type Params = {
  readonly id: string;
  readonly title?: string;
  readonly dot?: SessionRun['dot'];
  readonly run?: RunState;
  readonly stateWord?: string;
  readonly isFinished?: boolean;
  readonly isArchived?: boolean;
  readonly branches?: ReadonlyArray<WorkBranch>;
  readonly goneBranches?: ReadonlyArray<WorkBranch>;
  readonly startedAt?: number;
  readonly verb?: SessionRun['verb'];
};

type RunParams = {
  readonly dot: SessionRun['dot'];
  readonly isFinished: boolean;
};

const runOf = ({ dot, isFinished }: RunParams): RunState => {
  if (isFinished) {
    return 'over';
  }
  if (dot === 'needsYou' || dot === 'failed') {
    return 'needsYou';
  }
  if (dot === 'running') {
    return 'running';
  }
  return dot === 'stopped' ? 'stopped' : 'queued';
};

export const aSessionRun = ({
  id,
  title = id,
  dot = 'running',
  run,
  stateWord = 'Running',
  isFinished = false,
  isArchived = false,
  branches = [],
  goneBranches = [],
  startedAt = 0,
  verb = null,
}: Params): SessionRun => {
  const state = run ?? runOf({ dot, isFinished });
  return {
    id,
    kind: 'auto',
    shape: 'lead',
    title,
    origin: 'Lead',
    dot,
    run: state,
    stateWord,
    isInProgress: state === 'running' || state === 'needsYou',
    isWaiting: state === 'needsYou',
    isArchived,
    isFinished,
    isUnread: false,
    isRestartStopped: false,
    progress: '',
    startedAt,
    agentIds: [brandId<AgentId>({ value: `agent-${id}` })],
    open: { kind: 'auto', agentId: brandId<AgentId>({ value: `agent-${id}` }) },
    verb,
    branches,
    goneBranches,
  };
};
