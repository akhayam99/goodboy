import { isRecord } from '@goodboy/types/helpers';
import type { AutoLevel } from './level';
import { pullRequestRowOf, type PullRequestFrom } from './pullRequestReach';

export const LEAD_PERMISSION_VALUES = {
  approvePlan: ['ask', 'skip'],
  startReaders: ['ask', 'free'],
  startWriters: ['ask', 'afterPlan', 'free'],
  push: ['ask', 'whenChecksPass'],
  forcePush: ['ask', 'ownBranch'],
  pullRequest: ['ask', 'allow'],
  dependencies: ['ask', 'allow'],
  protectedFiles: ['ask', 'allow'],
  addProject: ['ask', 'whenAllowed', 'allow'],
  closeWork: ['you', 'lead'],
} as const;

export type LeadPermissionKey = keyof typeof LEAD_PERMISSION_VALUES;

export type LeadPermissionValue<K extends LeadPermissionKey> =
  (typeof LEAD_PERMISSION_VALUES)[K][number];

export type LeadPermissionRows = { readonly [K in LeadPermissionKey]: LeadPermissionValue<K> };

type PresetRows = Omit<LeadPermissionRows, 'pullRequest'>;

export const LEAD_PERMISSION_KEYS = [
  'approvePlan',
  'startReaders',
  'startWriters',
  'push',
  'forcePush',
  'pullRequest',
  'dependencies',
  'protectedFiles',
  'addProject',
  'closeWork',
] as const satisfies ReadonlyArray<LeadPermissionKey>;

const ASKS_OFTEN = {
  approvePlan: 'ask',
  startReaders: 'ask',
  startWriters: 'ask',
  push: 'ask',
  forcePush: 'ask',
  dependencies: 'ask',
  protectedFiles: 'ask',
  addProject: 'ask',
  closeWork: 'you',
} as const satisfies PresetRows;

const ASKS_BEFORE_RISKY_STEPS = {
  ...ASKS_OFTEN,
  startReaders: 'free',
} as const satisfies PresetRows;

const WORKS_ON_ITS_OWN = {
  ...ASKS_BEFORE_RISKY_STEPS,
  startWriters: 'afterPlan',
  push: 'whenChecksPass',
  addProject: 'whenAllowed',
} as const satisfies PresetRows;

const ASKS_ONLY_WHEN_UNCLEAR = {
  ...WORKS_ON_ITS_OWN,
  approvePlan: 'skip',
  startWriters: 'free',
  forcePush: 'ownBranch',
  dependencies: 'allow',
  protectedFiles: 'allow',
  addProject: 'allow',
} as const satisfies PresetRows;

const FREE_TO_ACT = {
  ...ASKS_ONLY_WHEN_UNCLEAR,
  closeWork: 'lead',
} as const satisfies PresetRows;

export const LEAD_PERMISSION_PRESETS = {
  1: ASKS_OFTEN,
  2: ASKS_BEFORE_RISKY_STEPS,
  3: WORKS_ON_ITS_OWN,
  4: ASKS_ONLY_WHEN_UNCLEAR,
  5: FREE_TO_ACT,
} as const satisfies Readonly<Record<AutoLevel, PresetRows>>;

export const LEAD_LOCKED_ROWS = ['mergeIsYou', 'agentsNeverPush', 'leadNeverWrites'] as const;

export type LeadLockedRow = (typeof LEAD_LOCKED_ROWS)[number];

export type LeadPermissions = Readonly<{
  rows: LeadPermissionRows;
  level: AutoLevel;
  spendLimitUsd: number | null;
  locked: ReadonlyArray<LeadLockedRow>;
}>;

type StoredParams = { readonly raw: string | null };

export const storedPullRequestOf = ({
  raw,
}: StoredParams): LeadPermissionValue<'pullRequest'> | null => {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw ?? 'null');
  } catch {
    parsed = null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  const value = parsed['pullRequest'];
  return value === 'ask' || value === 'allow' ? value : null;
};

export type LeadPermissionsParams = {
  readonly level: AutoLevel;
  readonly pullRequest: LeadPermissionValue<'pullRequest'> | null;
  readonly pullRequestFrom: PullRequestFrom;
  readonly isPullRequestAsked: boolean;
  readonly spendLimitUsd: number | null;
};

export const leadPermissionsOf = ({
  level,
  pullRequest,
  pullRequestFrom,
  isPullRequestAsked,
  spendLimitUsd,
}: LeadPermissionsParams): LeadPermissions => {
  const preset: PresetRows = LEAD_PERMISSION_PRESETS[level];
  return {
    rows: {
      ...preset,
      pullRequest:
        pullRequest ??
        pullRequestRowOf({ level, from: pullRequestFrom, isAsked: isPullRequestAsked }),
    },
    level,
    spendLimitUsd,
    locked: LEAD_LOCKED_ROWS,
  };
};

type LevelParams = { readonly level: AutoLevel };

export const isPlanApprovalSkippedAt = ({ level }: LevelParams): boolean =>
  LEAD_PERMISSION_PRESETS[level].approvePlan === 'skip';
