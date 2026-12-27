import type { IsoDateTime } from '@goodboy/types';
import type { WorkEntry } from '../work/workTypes';
import type { TimelineAgentEntry, TimelineTopLevelEntry } from './buildTimelineGroups';
import type { SpineLeadRun } from './spine/spineContext';

export type SpineState =
  | 'done'
  | 'failed'
  | 'needsYou'
  | 'running'
  | 'queued'
  | 'refused'
  | 'stopped'
  | 'blocked'
  | 'needsApproval'
  | 'skipped'
  | 'paused'
  | 'timedOut';

export type SpinePart =
  | Readonly<{ kind: 'text'; text: string }>
  | Readonly<{ kind: 'value'; text: string }>
  | Readonly<{
      kind: 'agent';
      label: string;
      role: string | null;
      agentId: string | null;
      isSubject: boolean;
    }>;

export type SpineOpen =
  | Readonly<{ kind: 'entry'; entry: TimelineTopLevelEntry }>
  | Readonly<{ kind: 'agent'; agentId: string }>;

export type SpineResult = 'plan' | 'report' | 'wireframe' | 'learning' | 'history';

export type SpineEvent = Readonly<{
  id: string;
  atMs: number;
  parts: ReadonlyArray<SpinePart>;
  text: string;
  subjectAgentId: string | null;
  ownerAgentId: string | null;
  ownerAtMs: number;
  agentIds: ReadonlyArray<string>;
  mountIds: ReadonlyArray<string>;
  open: SpineOpen | null;
  openLabel: string | null;
  result: SpineResult | null;
  details: ReadonlyArray<string>;
}>;

export type SpineFact = Readonly<{
  kind: 'fact';
  id: string;
  atMs: number;
  parts: ReadonlyArray<SpinePart>;
  text: string;
  entry: TimelineTopLevelEntry | null;
  agentIds: ReadonlyArray<string>;
  mountIds: ReadonlyArray<string>;
  details: ReadonlyArray<string>;
}>;

export type AgentFinish = readonly [agentId: string, finishedAt: IsoDateTime];

export type SpineRunKind = 'job' | 'agent';

export type SpineRun = Readonly<{
  kind: 'run';
  id: string;
  runKind: SpineRunKind;
  entry: TimelineAgentEntry;
  agentId: string;
  state: SpineState;
  stateWord: string;
  question: string | null;
  title: string;
  atMs: number;
  meta: ReadonlyArray<string>;
  isUnread: boolean;
  events: ReadonlyArray<SpineEvent>;
  agentIds: ReadonlyArray<string>;
  finishes: ReadonlyArray<AgentFinish>;
  mountIds: ReadonlyArray<string>;
  text: string;
}>;

export type SpineRequest = Readonly<{
  kind: 'request';
  id: string;
  lead: SpineLeadRun;
  leadAgentId: string;
  entry: TimelineAgentEntry;
  work: WorkEntry;
  question: string | null;
  extras: ReadonlyArray<SpineEvent>;
  atMs: number;
  isUnread: boolean;
  agentIds: ReadonlyArray<string>;
  finishes: ReadonlyArray<AgentFinish>;
  mountIds: ReadonlyArray<string>;
  text: string;
}>;

export type SpineDay = Readonly<{ kind: 'day'; id: string; label: string }>;

export type SpineTopItem = SpineFact | SpineRun | SpineRequest;

export type SpineItem = SpineDay | SpineTopItem;
