import { describe, expect, it } from 'vitest';
import { AUTO_LEVELS, toolModeOfLevel } from './level';
import {
  LEAD_PERMISSION_KEYS,
  LEAD_PERMISSION_PRESETS,
  LEAD_PERMISSION_VALUES,
  leadPermissionsOf,
  storedPullRequestOf,
  type LeadPermissionKey,
} from './permissions';

type RankParams = {
  readonly key: LeadPermissionKey;
  readonly value: string;
};

const rankOf = ({ key, value }: RankParams): number => {
  const values: ReadonlyArray<string> = LEAD_PERMISSION_VALUES[key];
  return values.indexOf(value);
};

describe('the five levels', () => {
  it('grant at each level everything the level below grants', () => {
    for (const level of AUTO_LEVELS.slice(1)) {
      const below = LEAD_PERMISSION_PRESETS[AUTO_LEVELS[AUTO_LEVELS.indexOf(level) - 1] ?? 1];
      const here = LEAD_PERMISSION_PRESETS[level];
      for (const key of LEAD_PERMISSION_KEYS.filter((candidate) => candidate !== 'pullRequest')) {
        expect(rankOf({ key, value: here[key] })).toBeGreaterThanOrEqual(
          rankOf({ key, value: below[key] }),
        );
      }
    }
  });

  it('let only levels 4 and 5 force push the run branch and only 5 close the work', () => {
    expect(AUTO_LEVELS.map((level) => LEAD_PERMISSION_PRESETS[level].forcePush)).toEqual([
      'ask',
      'ask',
      'ask',
      'ownBranch',
      'ownBranch',
    ]);
    expect(AUTO_LEVELS.map((level) => LEAD_PERMISSION_PRESETS[level].closeWork)).toEqual([
      'you',
      'you',
      'you',
      'you',
      'lead',
    ]);
  });

  it('leave the pull request to the workspace setting, not to the level', () => {
    for (const level of AUTO_LEVELS) {
      expect(Object.keys(LEAD_PERMISSION_PRESETS[level])).not.toContain('pullRequest');
    }
  });

  it('map the agent tools to ask first, edits allowed, then full access', () => {
    expect(AUTO_LEVELS.map((level) => toolModeOfLevel({ level }))).toEqual([
      'default',
      'acceptEdits',
      'bypassPermissions',
      'bypassPermissions',
      'bypassPermissions',
    ]);
  });
});

const RUN = {
  pullRequest: null,
  pullRequestFrom: 3,
  isPullRequestAsked: false,
} as const;

describe('leadPermissionsOf', () => {
  it('reads the preset of the level and keeps merge with you', () => {
    const permissions = leadPermissionsOf({ ...RUN, level: 3, spendLimitUsd: 12 });

    expect(permissions.rows).toEqual({ ...LEAD_PERMISSION_PRESETS[3], pullRequest: 'allow' });
    expect(permissions.spendLimitUsd).toBe(12);
    expect(permissions.locked).toContain('mergeIsYou');
  });

  it('keeps a stored pull request ask at every level', () => {
    for (const level of AUTO_LEVELS) {
      const { rows } = leadPermissionsOf({
        ...RUN,
        level,
        pullRequest: 'ask',
        spendLimitUsd: null,
      });
      expect(rows.pullRequest).toBe('ask');
    }
  });
});

describe('storedPullRequestOf', () => {
  it('reads only a valid pull request row', () => {
    expect(storedPullRequestOf({ raw: '{"pullRequest":"ask","push":"ask"}' })).toBe('ask');
    expect(storedPullRequestOf({ raw: '{"pullRequest":"maybe"}' })).toBeNull();
    expect(storedPullRequestOf({ raw: '{' })).toBeNull();
    expect(storedPullRequestOf({ raw: null })).toBeNull();
  });
});
