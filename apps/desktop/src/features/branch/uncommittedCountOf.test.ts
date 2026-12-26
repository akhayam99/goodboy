// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { WorktreeStatus } from '@goodboy/types';
import { uncommittedCountOf } from './uncommittedCountOf';

const STATUS: WorktreeStatus = {
  branch: 'hl/retry-cap',
  head: '7c41e0a',
  headSubject: 'Cap the retries',
  upstreamDistance: { kind: 'known', ahead: 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: 1, behind: 0 },
  workingTree: { kind: 'known', staged: 1, unstaged: 1, untracked: 1, unmerged: 0, changed: 3 },
  upstream: 'origin/hl/retry-cap',
  inProgress: null,
};

describe('uncommittedCountOf', () => {
  it('counts the open files of the branch', () => {
    expect(uncommittedCountOf({ status: STATUS, isFolderBusy: false })).toBe(3);
  });

  it.each([
    ['an agent writes there', { status: STATUS, isFolderBusy: true }],
    ['no branch is checked out', { status: { ...STATUS, branch: null }, isFolderBusy: false }],
    [
      'a rebase is open',
      { status: { ...STATUS, inProgress: 'rebase' as const }, isFolderBusy: false },
    ],
    ['nothing was read yet', { status: null, isFolderBusy: false }],
  ])('offers nothing to commit while %s', (_name, params) => {
    expect(uncommittedCountOf(params)).toBe(0);
  });
});
