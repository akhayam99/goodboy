import type { AutoLevel } from './level';
import { LEAD_PERMISSION_PRESETS } from './permissions';
import { isAutoWriterRole, type AutoDelegationRole } from './roles';

export type LevelGate = 'ask' | 'free' | 'agentFirst' | 'agentOnly';

export type LevelPermissionAction =
  | 'approvePlan'
  | 'push'
  | 'forcePush'
  | 'dependencies'
  | 'protectedFiles'
  | 'addProject'
  | 'closeWork'
  | 'pullRequestText'
  | 'closePullRequest';

export type LevelDecision =
  | Readonly<{ kind: 'product' }>
  | Readonly<{ kind: 'permission'; action: 'startJob'; job: AutoDelegationRole }>
  | Readonly<{ kind: 'permission'; action: LevelPermissionAction }>;

const PRODUCT_GATE_OF_LEVEL = {
  1: 'ask',
  2: 'ask',
  3: 'agentFirst',
  4: 'agentFirst',
  5: 'agentOnly',
} as const satisfies Readonly<Record<AutoLevel, LevelGate>>;

const PULL_REQUEST_TEXT_GATE_OF_LEVEL = {
  1: 'ask',
  2: 'ask',
  3: 'free',
  4: 'free',
  5: 'free',
} as const satisfies Readonly<Record<AutoLevel, LevelGate>>;

const CLOSE_PULL_REQUEST_GATE_OF_LEVEL = {
  1: 'ask',
  2: 'ask',
  3: 'ask',
  4: 'free',
  5: 'free',
} as const satisfies Readonly<Record<AutoLevel, LevelGate>>;

type GateParams = {
  readonly level: AutoLevel;
  readonly decision: LevelDecision;
};

type AskedParams = { readonly value: string };

const isAsked = ({ value }: AskedParams): boolean => value === 'ask' || value === 'you';

export const levelGateOf = ({ level, decision }: GateParams): LevelGate => {
  if (decision.kind === 'product') {
    return PRODUCT_GATE_OF_LEVEL[level];
  }
  if (decision.action === 'pullRequestText') {
    return PULL_REQUEST_TEXT_GATE_OF_LEVEL[level];
  }
  if (decision.action === 'closePullRequest') {
    return CLOSE_PULL_REQUEST_GATE_OF_LEVEL[level];
  }
  const preset = LEAD_PERMISSION_PRESETS[level];
  if (decision.action === 'startJob') {
    const value = isAutoWriterRole({ role: decision.job })
      ? preset.startWriters
      : preset.startReaders;
    return isAsked({ value }) ? 'ask' : 'free';
  }
  return isAsked({ value: preset[decision.action] }) ? 'ask' : 'free';
};
