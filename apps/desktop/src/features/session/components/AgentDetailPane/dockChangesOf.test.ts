import { describe, expect, it } from 'vitest';
import type { WorktreeStatus } from '@goodboy/types';
import { dockChangesOf } from './dockChangesOf';

const statusOf = ({
  changed = 0,
  unmerged = 0,
  ahead = 0,
  behind = 0,
}: {
  readonly changed?: number;
  readonly unmerged?: number;
  readonly ahead?: number;
  readonly behind?: number;
}): WorktreeStatus => ({
  branch: null,
  head: null,
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  mainDistance: { kind: 'known', ahead, behind },
  workingTree: { kind: 'known', staged: 0, unstaged: changed, untracked: 0, unmerged, changed },
  upstream: null,
  inProgress: null,
});

describe('dockChangesOf', () => {
  it('says nothing before a status arrived', () => {
    expect(dockChangesOf({ status: undefined })).toBeNull();
  });

  it('says nothing for a branch with nothing on it', () => {
    expect(dockChangesOf({ status: statusOf({}) })).toBeNull();
  });

  it('says nothing for a branch that is only behind', () => {
    expect(dockChangesOf({ status: statusOf({ behind: 4 }) })).toBeNull();
  });

  it('says nothing when the working tree is unknown and nothing is ahead', () => {
    const status: WorktreeStatus = {
      ...statusOf({}),
      workingTree: { kind: 'unknown', reason: 'no-upstream' },
    };

    expect(dockChangesOf({ status })).toBeNull();
  });

  it('counts the commits ahead of a clean branch', () => {
    expect(dockChangesOf({ status: statusOf({ ahead: 10 }) })).toEqual({
      kind: 'commits',
      count: 10,
      sentence: '10 commits',
    });
    expect(dockChangesOf({ status: statusOf({ ahead: 1 }) })?.sentence).toBe('1 commit');
  });

  it('counts changed files before commits', () => {
    expect(dockChangesOf({ status: statusOf({ changed: 2, ahead: 10 }) })).toEqual({
      kind: 'files',
      count: 2,
      sentence: '2 files changed',
    });
  });

  it('counts conflicts before files and commits', () => {
    expect(dockChangesOf({ status: statusOf({ unmerged: 2, changed: 5, ahead: 3 }) })).toEqual({
      kind: 'conflicts',
      count: 2,
      sentence: '2 conflicts',
    });
  });

  it('says nothing for commits already pushed to the upstream', () => {
    const status: WorktreeStatus = {
      ...statusOf({ ahead: 3 }),
      upstream: 'origin/ak/fix-retry',
      upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
    };

    expect(dockChangesOf({ status })).toBeNull();
  });

  it('counts only the commits the upstream has not seen', () => {
    const status: WorktreeStatus = {
      ...statusOf({ ahead: 3 }),
      upstream: 'origin/ak/fix-retry',
      upstreamDistance: { kind: 'known', ahead: 1, behind: 0 },
    };

    expect(dockChangesOf({ status })?.sentence).toBe('1 commit');
  });
});
