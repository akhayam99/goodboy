import type { SpineState } from '@goodboy/ui/run-spine';
import type {
  TimelineAgentEntry,
  TimelineQuestionEntry,
  TimelineTopLevelEntry,
} from './buildTimelineGroups';

export type SpineTone = 'ok' | 'bad' | 'warn' | 'neutral';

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
  | Readonly<{ kind: 'agent'; agentId: string; label: string }>
  | Readonly<{ kind: 'request'; agentId: string; requestIndex: number }>;

export type SpineFold = Readonly<{
  runId: string;
  requestIndex: number;
  agentCount: number;
  failedCount: number;
  reportCount: number;
  hidden: ReadonlyArray<SpineEvent>;
}>;

export type SpineResult =
  'files' | 'plan' | 'report' | 'wireframe' | 'learning' | 'history' | 'refused';

export type SpineEvent = Readonly<{
  id: string;
  atMs: number;
  tone: SpineTone;
  parts: ReadonlyArray<SpinePart>;
  text: string;
  subjectAgentId: string | null;
  agentIds: ReadonlyArray<string>;
  mountIds: ReadonlyArray<string>;
  requestIndex: number | null;
  open: SpineOpen | null;
  openLabel: string | null;
  answer: TimelineQuestionEntry | null;
  isAsk: boolean;
  result: SpineResult | null;
  fold: SpineFold | null;
  details: ReadonlyArray<string>;
}>;

export type SpineFact = Readonly<{
  kind: 'fact';
  id: string;
  atMs: number;
  parts: ReadonlyArray<SpinePart>;
  text: string;
  entry: TimelineTopLevelEntry | null;
  mountIds: ReadonlyArray<string>;
  details: ReadonlyArray<string>;
  isUnread: boolean;
}>;

export type SpineRunKind = 'lead' | 'job' | 'agent';

export type SpineRun = Readonly<{
  kind: 'run';
  id: string;
  runKind: SpineRunKind;
  entry: TimelineAgentEntry;
  agentId: string;
  state: SpineState;
  stateWord: string;
  title: string;
  atMs: number;
  startedAtMs: number | null;
  meta: ReadonlyArray<string>;
  isOpenByDefault: boolean;
  isUnread: boolean;
  events: ReadonlyArray<SpineEvent>;
  agentIds: ReadonlyArray<string>;
  mountIds: ReadonlyArray<string>;
  text: string;
}>;

export type SpineDay = Readonly<{ kind: 'day'; id: string; label: string }>;

export type SpineItem = SpineDay | SpineFact | SpineRun;

export type SpineTopItem = SpineFact | SpineRun;
