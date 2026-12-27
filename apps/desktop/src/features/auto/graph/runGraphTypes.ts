import type { AutoCloseAs, EnvelopeVerdict } from '@goodboy/core/auto';
import type { AutoOutcome } from '@goodboy/db';
import type { AgentId, PullRequestHost } from '@goodboy/types';
import type { AgentState } from '../../workTreeModel/agentStateOf';
import type { AgentEvent } from './agentEventTypes';

export type RunGraphStateKey =
  | 'done'
  | 'failed'
  | 'needs_you'
  | 'running'
  | 'queued'
  | 'refused'
  | 'stopped'
  | 'blocked'
  | 'needs_approval'
  | 'skipped'
  | 'timed_out';

export type RunGraphStartedBy = Readonly<{
  source: 'lead' | 'agent' | 'answer' | 'adopted';
  atMs: number;
  runId: string | null;
  parentNumber: string | null;
  readResultNumbers: ReadonlyArray<string>;
  isAfterMessage: boolean;
  replacesNumber: string | null;
}>;

export type RunGraphTry = Readonly<{
  delegationId: string;
  atMs: number;
  settledAtMs: number | null;
  outcome: AutoOutcome | null;
  provider: string | null;
  model: string | null;
  failovers: ReadonlyArray<string>;
}>;

export type RunGraphRefusal = Readonly<{
  action: string;
  code: string;
  reason: string;
}>;

export type RunGraphNote = Readonly<{
  kind: 'refused_before';
  code: string;
  reason: string;
  atMs: number;
}>;

export type RunGraphMade = Readonly<{
  changedFileCount: number;
  changedPaths: ReadonlyArray<string>;
  changedTotals: Readonly<{ files: number; added: number; removed: number }> | null;
  isPushed: boolean;
  pullRequest: Readonly<{ host: PullRequestHost | null; url: string | null }> | null;
  reportCount: number;
  questionCount: number;
}>;

export type RunGraphStory = Readonly<{
  firstLine: string | null;
  verdict: EnvelopeVerdict | null;
  made: RunGraphMade;
  startedBy: RunGraphStartedBy;
  provider: string | null;
  model: string | null;
  effort: string | null;
  spendUsd: number | null;
  tries: ReadonlyArray<RunGraphTry>;
}>;

export type RunGraphRow = Readonly<{
  key: string;
  kind: 'agent' | 'refusal';
  number: string;
  depth: number;
  parentKey: string | null;
  agentId: AgentId | null;
  delegationId: string | null;
  role: string;
  noun: string;
  title: string;
  state: AgentState | null;
  stateKey: RunGraphStateKey;
  stateWord: string;
  closedAs: AutoCloseAs | null;
  outcome: AutoOutcome | null;
  createdAt: number;
  settledAt: number | null;
  requestIndex: number;
  isSettled: boolean;
  replacesKey: string | null;
  replacedByKey: string | null;
  refusal: RunGraphRefusal | null;
  notes: ReadonlyArray<RunGraphNote>;
  story: RunGraphStory;
}>;

export type RunGraphFold = Readonly<{
  key: string;
  requestIndex: number;
  rowKeys: ReadonlyArray<string>;
  agentCount: number;
  refusedCount: number;
  countsByState: Readonly<Partial<Record<RunGraphStateKey, number>>>;
  reportCount: number;
  startedAtMs: number;
  endedAtMs: number;
  firstNumber: string;
  lastNumber: string;
}>;

export type RunGraphItem =
  Readonly<{ kind: 'row'; row: RunGraphRow }> | Readonly<{ kind: 'fold'; fold: RunGraphFold }>;

export type RunGraphCounts = Readonly<{
  agents: number;
  refused: number;
  byState: Readonly<Partial<Record<RunGraphStateKey, number>>>;
}>;

export type RunGraph = Readonly<{
  rows: ReadonlyArray<RunGraphRow>;
  items: ReadonlyArray<RunGraphItem>;
  folds: ReadonlyArray<RunGraphFold>;
  counts: RunGraphCounts;
  rowByKey: ReadonlyMap<string, RunGraphRow>;
  rowKeyByAgentId: ReadonlyMap<AgentId, string>;
}>;

export type RunGraphModel = Readonly<{
  graph: RunGraph;
  events: ReadonlyArray<AgentEvent>;
}>;
