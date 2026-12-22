import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS, type AutoLevel } from './level';
import { levelGateOf, type LevelGate, type LevelPermissionAction } from './levelGate';
import { AUTO_DELEGATION_ROLES, type AutoDelegationRole } from './roles';

const READERS: ReadonlyArray<AutoDelegationRole> = ['scout', 'planner', 'investigator', 'reviewer'];

const BUILDERS = AUTO_DELEGATION_ROLES.filter((role) => !READERS.includes(role));

const FREE_FROM = {
  approvePlan: 4,
  push: 3,
  forcePush: 3,
  dependencies: 4,
  protectedFiles: 4,
  addProject: 3,
  closeWork: 5,
  pullRequestText: 3,
  closePullRequest: 4,
} as const satisfies Readonly<Record<LevelPermissionAction, AutoLevel>>;

const PRODUCT_AT = {
  1: 'ask',
  2: 'ask',
  3: 'agentFirst',
  4: 'agentFirst',
  5: 'agentOnly',
} as const satisfies Readonly<Record<AutoLevel, LevelGate>>;

const ACTIONS = [
  'approvePlan',
  'push',
  'forcePush',
  'dependencies',
  'protectedFiles',
  'addProject',
  'closeWork',
  'pullRequestText',
  'closePullRequest',
] as const satisfies ReadonlyArray<LevelPermissionAction>;

describe('the level gate', () => {
  it.each(AUTO_LEVELS)('answers a product choice at level %i from the level alone', (level) => {
    expect(levelGateOf({ level, decision: { kind: 'product' } })).toBe(PRODUCT_AT[level]);
  });

  it.each(ACTIONS)('answers the permission %s as the table says at every level', (action) => {
    for (const level of AUTO_LEVELS) {
      expect(levelGateOf({ level, decision: { kind: 'permission', action } })).toBe(
        level >= FREE_FROM[action] ? 'free' : 'ask',
      );
    }
  });

  it.each(READERS)('starts the reader job %s without asking from level 2', (job) => {
    for (const level of AUTO_LEVELS) {
      expect(
        levelGateOf({ level, decision: { kind: 'permission', action: 'startJob', job } }),
      ).toBe(level >= 2 ? 'free' : 'ask');
    }
  });

  it.each(BUILDERS)('starts the builder job %s without asking from level 3', (job) => {
    for (const level of AUTO_LEVELS) {
      expect(
        levelGateOf({ level, decision: { kind: 'permission', action: 'startJob', job } }),
      ).toBe(level >= 3 ? 'free' : 'ask');
    }
  });

  it('answers a permission only ask or free and a product choice never free', () => {
    for (const level of AUTO_LEVELS) {
      expect(levelGateOf({ level, decision: { kind: 'product' } })).not.toBe('free');
      for (const action of ACTIONS) {
        expect(['ask', 'free']).toContain(
          levelGateOf({ level, decision: { kind: 'permission', action } }),
        );
      }
    }
  });
});
