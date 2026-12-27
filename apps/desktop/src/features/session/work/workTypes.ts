import type { AgentId, MountId, PullRequestStateKind } from '@goodboy/types';
import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import type { AnswerPart } from './answerPartsOf';

export type LeadText = Readonly<{
  startMs: number;
  endMs: number;
  text: string;
}>;

export type LeadSpeech = Readonly<{
  texts: ReadonlyArray<LeadText>;
  readMs: ReadonlyArray<number>;
  fromMs: number | null;
  missing: Exclude<WorkAnswerGap, 'below'>;
}>;

export type WorkAnswer = Readonly<{
  line: string;
  parts: ReadonlyArray<AnswerPart>;
  written: string;
}>;

export type WorkAnswerGap = 'reading' | 'failed' | 'gone' | 'below';

export type WorkState = 'needsYou' | 'running' | 'notOk' | 'stopped' | 'done';

export type WorkRequest = Readonly<{
  url: string | null;
  label: string;
  state: PullRequestStateKind | null;
  mountId: MountId | null;
}>;

export type WorkArtifact = Readonly<{
  id: string;
  kind: 'plan' | 'report' | 'wireframe';
  title: string;
}>;

export type WorkFiles = Readonly<{
  count: number;
  added: number | null;
  removed: number | null;
  agentId: AgentId | null;
}>;

export type WorkResults = Readonly<{
  requests: ReadonlyArray<WorkRequest>;
  files: WorkFiles | null;
  artifacts: ReadonlyArray<WorkArtifact>;
  isPushed: boolean;
}>;

export type WorkAgent = Readonly<{
  row: RunGraphRow;
  isRepaired: boolean;
  repairedByKey: string | null;
  isBeingRedone: boolean;
  helpers: ReadonlyArray<WorkAgent>;
}>;

export type WorkStep = Readonly<{
  key: string;
  label: string;
  title: string;
  agents: ReadonlyArray<WorkAgent>;
}>;

export type WorkEntry = Readonly<{
  key: string;
  index: number;
  atMs: number;
  request: string | null;
  addedText: string | null;
  isByAssistant: boolean;
  answer: WorkAnswer | null;
  answerGap: WorkAnswerGap | null;
  state: WorkState;
  isLive: boolean;
  isLeadAsking: boolean;
  isRunStopped: boolean;
  results: WorkResults;
  steps: ReadonlyArray<WorkStep>;
  agents: ReadonlyArray<WorkAgent>;
  rows: ReadonlyArray<WorkAgent>;
}>;
