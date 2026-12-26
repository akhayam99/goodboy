import type { ProjectId, SessionStageInfo } from '@goodboy/types';

export type BoardAsk = Readonly<{
  id: string;
  mountId: string | null;
  leadId: string | null;
}>;

export type BoardAgent = Readonly<{
  id: string;
  leadId: string | null;
  mountId: string | null;
  isRunning: boolean;
  isBlocked: boolean;
  isFailed: boolean;
}>;

export type BoardLead = Readonly<{
  id: string;
  mountIds: ReadonlyArray<string>;
  word: string;
  isRunning: boolean;
  isBlocked: boolean;
  isPlanWaiting: boolean;
  isPausedAtLimit: boolean;
  isFailed: boolean;
}>;

export type BoardGroupId = 'needs-you' | 'in-progress' | 'merged' | 'closed' | 'not-on-branch';

export type BoardRow = Readonly<{
  id: string;
  mountId: string | null;
  projectId: ProjectId | null;
  projectName: string | null;
  branch: string | null;
  group: BoardGroupId;
  isMerged: boolean;
  isClosed: boolean;
  isSettled: boolean;
  stage: SessionStageInfo;
  checks: 'success' | 'failure' | 'pending' | null;
  askIds: ReadonlyArray<string>;
  agentIds: ReadonlyArray<string>;
  leadIds: ReadonlyArray<string>;
  needsYouIds: ReadonlyArray<string>;
}>;

export type BoardGroup = Readonly<{
  id: BoardGroupId;
  label: string;
  rowIds: ReadonlyArray<string>;
  visibleRowIds: ReadonlyArray<string>;
  hiddenCount: number;
}>;

export type BranchBoard = Readonly<{
  rows: ReadonlyArray<BoardRow>;
  groups: ReadonlyArray<BoardGroup>;
}>;
