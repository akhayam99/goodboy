import { describe, expect, it } from 'vitest';
import type { BranchCommit, FileDiff } from '@goodboy/types';
import { branchFocusOf } from './branchFocusOf';

type FileParams = {
  readonly path: string;
  readonly additions: number;
  readonly deletions: number;
};

const fileOf = ({ path, additions, deletions }: FileParams): FileDiff => ({
  path,
  status: 'modified',
  additions,
  deletions,
  binary: false,
  hunks: [],
});

const COMMIT: BranchCommit = {
  sha: 'a1b2c3d4e5f6',
  shortSha: 'a1b2c3d',
  subject: 'Retry the ledger export once',
  author: 'Maya Ortiz',
  timestamp: 0,
  pushed: false,
  parentSha: null,
};

const DIFF = {
  view: { kind: 'branch' as const },
  isLoading: false,
  error: null,
  files: [
    fileOf({ path: 'src/ledger/export.ts', additions: 12, deletions: 3 }),
    fileOf({ path: 'src/ledger/retry.ts', additions: 5, deletions: 0 }),
  ],
  commits: [COMMIT],
};

const COMMIT_VIEW = { kind: 'commit' as const, sha: COMMIT.sha };

describe('branchFocusOf', () => {
  it('names the file and its lines', () => {
    expect(
      branchFocusOf({ focus: { kind: 'branch', path: 'src/ledger/export.ts' }, diff: DIFF }),
    ).toEqual({ kind: 'file', title: 'src/ledger/export.ts', line: '+12 -3' });
  });

  it('names the commit and the lines of all its files', () => {
    expect(
      branchFocusOf({
        focus: { kind: 'commit', sha: COMMIT.sha, path: null },
        diff: { ...DIFF, view: COMMIT_VIEW },
      }),
    ).toEqual({ kind: 'commit', title: 'Retry the ledger export once', line: '+17 -3' });
  });

  it('says no count while the lines are not read, never zero', () => {
    const loading = branchFocusOf({
      focus: { kind: 'branch', path: 'src/ledger/export.ts' },
      diff: { ...DIFF, isLoading: true, files: [] },
    });
    const failed = branchFocusOf({
      focus: { kind: 'branch', path: 'src/ledger/export.ts' },
      diff: { ...DIFF, error: 'git failed' },
    });
    expect(loading?.line).toBeNull();
    expect(failed?.line).toBeNull();
  });

  it('is the branch page again once another view is picked', () => {
    expect(
      branchFocusOf({ focus: { kind: 'commit', sha: COMMIT.sha, path: null }, diff: DIFF }),
    ).toBeNull();
    expect(branchFocusOf({ focus: { kind: 'branch', path: null }, diff: DIFF })).toBeNull();
    expect(branchFocusOf({ focus: null, diff: DIFF })).toBeNull();
  });
});
