import { describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import type { WorktreeWriterLease } from '../../../../features/worktree/worktree';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import type { ApplyLeadEditParams } from '../ports';
import { applyLeadEditPortOf, type LeadEditMountFacts } from './applyLeadEditPortOf';

const WORKTREE = '/work/harborline/notify-relay';

const lease = (isGranted: boolean): WorktreeWriterLease => ({
  path: WORKTREE,
  holder: 'agent-9',
  token: isGranted ? 'token-1' : null,
  runId: null,
  isGranted,
  hasExited: false,
  waiting: [],
});

const MOUNT: LeadEditMountFacts = {
  revision: 5,
  worktreePath: WORKTREE,
  branch: 'ak/notify-queue',
  baseBranch: 'main',
};

const PARAMS: ApplyLeadEditParams = {
  sessionId: brandId<SessionId>({ value: 'session-1' }),
  mountId: 'mount-notify-relay',
  mountRevision: 5,
  worktreePath: WORKTREE,
  branch: 'ak/notify-queue',
  message: 'docs: fix receive',
  edits: [{ file: 'README.md', oldText: 'recieve', newText: 'receive' }],
  holder: 'lead-edit:run-1',
};

const APPLIED = {
  sha: 'a1f3c9e',
  parentSha: 'b2e4d8f',
  branch: 'ak/notify-queue',
  files: [{ path: 'README.md', added: 1, removed: 1 }],
};

type DepsParams = {
  readonly mount?: LeadEditMountFacts | null;
  readonly isGranted?: boolean;
  readonly apply?: () => Promise<typeof APPLIED>;
};

const depsOf = ({ mount = MOUNT, isGranted = true, apply }: DepsParams = {}) => {
  const deps = {
    readMount: vi.fn(async () => mount),
    acquireWriter: vi.fn(async () => lease(isGranted)),
    cancelWriter: vi.fn(async () => lease(false)),
    releaseWriter: vi.fn(async () => lease(false)),
    apply: vi.fn(apply ?? (async () => APPLIED)),
  };
  return { deps, port: applyLeadEditPortOf(deps) };
};

describe('applyLeadEditPortOf', () => {
  it('holds the folder while it writes and lets it go after', async () => {
    const { deps, port } = depsOf();

    const outcome = await port(PARAMS);

    expect(outcome).toEqual({ kind: 'applied', ...APPLIED });
    expect(deps.acquireWriter).toHaveBeenCalledWith({ path: WORKTREE, holder: 'lead-edit:run-1' });
    expect(deps.releaseWriter).toHaveBeenCalledWith({ path: WORKTREE, holder: 'lead-edit:run-1' });
    expect(deps.apply).toHaveBeenCalledWith({
      worktreePath: WORKTREE,
      expectedBranch: 'ak/notify-queue',
      baseBranch: 'main',
      editKey: 'lead-edit:run-1',
      message: 'docs: fix receive',
      edits: PARAMS.edits,
    });
  });

  it('writes nothing when an agent holds the folder, and leaves the queue', async () => {
    const { deps, port } = depsOf({ isGranted: false });

    const outcome = await port(PARAMS);

    expect(outcome).toEqual({ kind: 'locked' });
    expect(deps.apply).not.toHaveBeenCalled();
    expect(deps.cancelWriter).toHaveBeenCalledWith({ path: WORKTREE, holder: 'lead-edit:run-1' });
    expect(deps.releaseWriter).not.toHaveBeenCalled();
  });

  it('reads the mount again after it holds the folder, and lets go when it moved', async () => {
    const { deps, port } = depsOf();
    deps.readMount.mockResolvedValueOnce(MOUNT).mockResolvedValueOnce({ ...MOUNT, revision: 6 });

    const outcome = await port(PARAMS);

    expect(outcome.kind).toBe('refused');
    expect(deps.apply).not.toHaveBeenCalled();
    expect(deps.releaseWriter).toHaveBeenCalledTimes(1);
  });

  it('reports a restore that failed as a failure to check, not as nothing changed', async () => {
    const { port } = depsOf({
      apply: async () => {
        throw new CommandError({
          kind: 'restore_failed',
          message: 'README.md could not be put back',
        });
      },
    });

    const outcome = await port(PARAMS);

    expect(outcome).toEqual({ kind: 'failed', message: 'README.md could not be put back' });
  });

  it.each([
    ['gone', null],
    ['on another revision', { ...MOUNT, revision: 6 }],
    ['on another branch', { ...MOUNT, branch: 'ak/other' }],
    ['at another path', { ...MOUNT, worktreePath: '/work/elsewhere' }],
  ])('refuses without a lock when the mount is %s', async (_name, mount) => {
    const { deps, port } = depsOf({ mount });

    const outcome = await port(PARAMS);

    expect(outcome.kind).toBe('refused');
    expect(deps.acquireWriter).not.toHaveBeenCalled();
    expect(deps.apply).not.toHaveBeenCalled();
  });

  it('turns a refusal of the command into its reason and still lets the folder go', async () => {
    const { deps, port } = depsOf({
      apply: async () => {
        throw new CommandError({ kind: 'stale', message: 'read the file again' });
      },
    });

    const outcome = await port(PARAMS);

    expect(outcome).toEqual({ kind: 'refused', message: 'read the file again' });
    expect(deps.releaseWriter).toHaveBeenCalledTimes(1);
  });

  it('reports a git or disk failure as a failure, and still lets the folder go', async () => {
    const { deps, port } = depsOf({
      apply: async () => {
        throw new CommandError({ kind: 'git', message: 'git failed: index.lock exists' });
      },
    });

    const outcome = await port(PARAMS);

    expect(outcome).toEqual({ kind: 'failed', message: 'git failed: index.lock exists' });
    expect(deps.releaseWriter).toHaveBeenCalledTimes(1);
  });
});
