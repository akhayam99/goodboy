import { describe, expect, it } from 'vitest';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
  type WorktreeStatus,
} from '@goodboy/types';
import { dockBranchesOf } from './dockBranchesOf';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

const mountOf = ({
  name,
  worktreePath,
  branch = `ak/${name}`,
}: {
  readonly name: string;
  readonly worktreePath: string;
  readonly branch?: string;
}): SessionProjectMount => ({
  mountId: brandId<MountId>({ value: `mount-${name}` }),
  sessionId: SESSION,
  projectId: brandId<ProjectId>({ value: `project-${name}` }),
  mountName: name,
  worktreePath,
  lastWorktreePath: null,
  repoRoot: worktreePath,
  branch,
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const dirty = (changed: number): WorktreeStatus => ({
  branch: null,
  head: null,
  headSubject: null,
  upstreamDistance: { kind: 'unknown', reason: 'no-upstream' },
  mainDistance: { kind: 'known', ahead: 0, behind: 0 },
  workingTree: { kind: 'known', staged: 0, unstaged: changed, untracked: 0, unmerged: 0, changed },
  upstream: null,
  inProgress: null,
});

describe('dockBranchesOf', () => {
  it('lists one entry per mount with changes, in mount order', () => {
    const branches = dockBranchesOf({
      mounts: [
        mountOf({ name: 'payments-api', worktreePath: '/work/payments-api' }),
        mountOf({ name: 'notify-relay', worktreePath: '/work/notify-relay' }),
      ],
      statuses: new Map([
        ['/work/notify-relay', dirty(7)],
        ['/work/payments-api', dirty(2)],
      ]),
    });

    expect(branches.map((branch) => [branch.branch, branch.sentence])).toEqual([
      ['ak/payments-api', '2 files changed'],
      ['ak/notify-relay', '7 files changed'],
    ]);
  });

  it('skips a mount whose status has not arrived', () => {
    const branches = dockBranchesOf({
      mounts: [mountOf({ name: 'ledger-core', worktreePath: '/work/ledger-core' })],
      statuses: new Map(),
    });

    expect(branches).toEqual([]);
  });

  it('skips a mount with nothing on it', () => {
    const branches = dockBranchesOf({
      mounts: [mountOf({ name: 'ledger-core', worktreePath: '/work/ledger-core' })],
      statuses: new Map([['/work/ledger-core', dirty(0)]]),
    });

    expect(branches).toEqual([]);
  });

  it('keeps the path each row opens and flags conflicts', () => {
    const conflicted: WorktreeStatus = {
      ...dirty(2),
      workingTree: { kind: 'known', staged: 0, unstaged: 0, untracked: 0, unmerged: 2, changed: 2 },
    };
    const branches = dockBranchesOf({
      mounts: [mountOf({ name: 'ledger-core', worktreePath: '/work/ledger-core' })],
      statuses: new Map([['/work/ledger-core', conflicted]]),
    });

    expect(branches).toEqual([
      {
        mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
        worktreePath: '/work/ledger-core',
        branch: 'ak/ledger-core',
        kind: 'conflicts',
        count: 2,
        sentence: '2 conflicts',
      },
    ]);
  });
});
