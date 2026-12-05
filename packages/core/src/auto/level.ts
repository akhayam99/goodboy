import {
  LEGACY_WORKFLOW_AUTONOMY,
  type ClaudePermissionMode,
  type WorkflowAutonomy,
} from '@goodboy/types';

export type AutoLevel = WorkflowAutonomy;

export const AUTO_LEVELS = [1, 2, 3, 4, 5] as const satisfies ReadonlyArray<AutoLevel>;

export const DEFAULT_AUTO_LEVEL: AutoLevel = 3;

type ParseParams = {
  readonly value: unknown;
};

export const parseAutoLevel = ({ value }: ParseParams): AutoLevel | null =>
  AUTO_LEVELS.find((candidate) => candidate === value) ??
  LEGACY_WORKFLOW_AUTONOMY.get(value) ??
  null;

const TOOL_MODE_OF_LEVEL = {
  1: 'default',
  2: 'acceptEdits',
  3: 'bypassPermissions',
  4: 'bypassPermissions',
  5: 'bypassPermissions',
} as const satisfies Readonly<Record<AutoLevel, ClaudePermissionMode>>;

type LevelParams = {
  readonly level: AutoLevel;
};

export const toolModeOfLevel = ({ level }: LevelParams): ClaudePermissionMode =>
  TOOL_MODE_OF_LEVEL[level];

export type LevelStops = 'everyStep' | 'afterPlan' | 'never';

const STOPS_OF_LEVEL = {
  1: 'everyStep',
  2: 'afterPlan',
  3: 'afterPlan',
  4: 'never',
  5: 'never',
} as const satisfies Readonly<Record<AutoLevel, LevelStops>>;

export const stopsOfLevel = ({ level }: LevelParams): LevelStops => STOPS_OF_LEVEL[level];

export type LevelDoubts = 'user' | 'agentFirst' | 'agentOnly';

const DOUBTS_OF_LEVEL = {
  1: 'user',
  2: 'user',
  3: 'agentFirst',
  4: 'agentFirst',
  5: 'agentOnly',
} as const satisfies Readonly<Record<AutoLevel, LevelDoubts>>;

export const doubtsOfLevel = ({ level }: LevelParams): LevelDoubts => DOUBTS_OF_LEVEL[level];
