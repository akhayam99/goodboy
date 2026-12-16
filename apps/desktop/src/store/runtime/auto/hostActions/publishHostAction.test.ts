import { describe, expect, it } from 'vitest';
import { hostActionKeyOf, hostActionMarkerOf, type HostAction } from '@goodboy/core/auto';
import type { PullRequestRefs } from '@goodboy/core/github';
import type { ReviewSourceThread } from '@goodboy/core/review-source';
import { publishHostAction, type HostPublisher } from './publishHostAction';

const THREAD_ID = 'PRRT_kwDOledger1';

type HostParams = {
  readonly comments: Array<string>;
  readonly threads: Array<ReviewSourceThread>;
  readonly base?: string;
  readonly defaultBranch?: string;
  readonly open?: ReadonlyArray<PullRequestRefs>;
};

const hostOf = ({
  comments,
  threads,
  base = 'release-2.4',
  defaultBranch = 'main',
  open = [],
}: HostParams) => {
  const writes: Array<string> = [];
  let currentBase = base;
  const publisher: HostPublisher = {
    listComments: async () => comments,
    createComment: async ({ body }) => {
      writes.push(`comment:${body}`);
      comments.push(body);
    },
    listThreads: async () => threads,
    reply: async ({ threadId, body }) => {
      writes.push(`reply:${threadId}:${body}`);
    },
    resolve: async ({ threadId }) => {
      writes.push(`resolve:${threadId}`);
    },
    readBase: async () => currentBase,
    retarget: async ({ base: next }) => {
      writes.push(`retarget:${next}`);
      currentBase = next;
    },
    readDefaultBranch: async () => defaultBranch,
    listOpenPullRequests: async () => open,
    deleteBranch: async ({ name }) => {
      writes.push(`delete:${name}`);
    },
  };
  return { publisher, writes };
};

const threadOf = ({ isResolved }: { readonly isResolved: boolean }): ReviewSourceThread => ({
  threadId: 'thread-1',
  providerThreadId: THREAD_ID,
  isResolved,
  comments: [],
});

const keyOf = ({ action }: { readonly action: HostAction }): string =>
  hostActionKeyOf({ treeId: 'tree-harborline', action });

describe('publishHostAction', () => {
  it('posts a comment through the host port once, then reports it already done', async () => {
    const action: HostAction = { kind: 'comment', body: 'The ledger export is ready.' };
    const host = hostOf({ comments: [], threads: [] });
    const first = await publishHostAction({
      publisher: host.publisher,
      action,
      key: keyOf({ action }),
    });
    const second = await publishHostAction({
      publisher: host.publisher,
      action,
      key: keyOf({ action }),
    });
    expect(first.kind).toBe('done');
    expect(second.kind).toBe('already');
    expect(host.writes).toHaveLength(1);
    expect(host.writes[0]).toContain(hostActionMarkerOf({ key: keyOf({ action }) }));
  });

  it('replies to a thread once and resolves it once', async () => {
    const reply: HostAction = { kind: 'reply', threadId: THREAD_ID, body: 'Fixed.' };
    const resolve: HostAction = { kind: 'resolve', threadId: THREAD_ID };
    const host = hostOf({ comments: [], threads: [threadOf({ isResolved: false })] });
    const replied = await publishHostAction({
      publisher: host.publisher,
      action: reply,
      key: keyOf({ action: reply }),
    });
    const resolved = await publishHostAction({
      publisher: host.publisher,
      action: resolve,
      key: keyOf({ action: resolve }),
    });
    expect([replied.kind, resolved.kind]).toEqual(['done', 'done']);
    expect(host.writes).toEqual([
      `reply:${THREAD_ID}:Fixed.\n\n${hostActionMarkerOf({ key: keyOf({ action: reply }) })}`,
      `resolve:${THREAD_ID}`,
    ]);
  });

  it('does not resolve a thread that is already resolved', async () => {
    const action: HostAction = { kind: 'resolve', threadId: THREAD_ID };
    const host = hostOf({ comments: [], threads: [threadOf({ isResolved: true })] });
    const outcome = await publishHostAction({
      publisher: host.publisher,
      action,
      key: keyOf({ action }),
    });
    expect(outcome.kind).toBe('already');
    expect(host.writes).toEqual([]);
  });

  it('reports a thread that is not on the pull request, never silently', async () => {
    const action: HostAction = { kind: 'resolve', threadId: 'PRRT_unknown' };
    const host = hostOf({ comments: [], threads: [threadOf({ isResolved: false })] });
    const outcome = await publishHostAction({
      publisher: host.publisher,
      action,
      key: keyOf({ action }),
    });
    expect(outcome.kind).toBe('failed');
    expect(outcome.line).toContain('PRRT_unknown');
    expect(host.writes).toEqual([]);
  });

  it('reports a host error as a failed action', async () => {
    const action: HostAction = { kind: 'comment', body: 'Ready.' };
    const host = hostOf({ comments: [], threads: [] });
    const outcome = await publishHostAction({
      publisher: {
        ...host.publisher,
        createComment: async () => {
          throw new Error('rate limited');
        },
      },
      action,
      key: keyOf({ action }),
    });
    expect(outcome.kind).toBe('failed');
    expect(outcome.line).toContain('rate limited');
  });

  describe('retarget', () => {
    const action: HostAction = { kind: 'retarget', base: 'main' };

    it('changes the base once and keeps the old base for the undo', async () => {
      const host = hostOf({ comments: [], threads: [] });
      const first = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
      });
      const retry = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
      });
      expect(first).toMatchObject({ kind: 'done', previousBase: 'release-2.4' });
      expect(retry.kind).toBe('already');
      expect(host.writes).toEqual(['retarget:main']);
    });

    it('reports a host error and leaves the base as it was, so a retry can run', async () => {
      const host = hostOf({ comments: [], threads: [] });
      const failed = await publishHostAction({
        publisher: {
          ...host.publisher,
          retarget: async () => {
            throw new Error('base branch does not exist');
          },
        },
        action,
        key: keyOf({ action }),
      });
      expect(failed.kind).toBe('failed');
      expect(failed.line).toContain('base branch does not exist');
      const retry = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
      });
      expect(retry.kind).toBe('done');
      expect(host.writes).toEqual(['retarget:main']);
    });
  });

  describe('deleteBranch', () => {
    const action: HostAction = { kind: 'deleteBranch', name: 'release-2.4' };

    it('asks instead of deleting, and says it cannot be undone', async () => {
      const host = hostOf({ comments: [], threads: [] });
      const outcome = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
      });
      expect(outcome.kind).toBe('asked');
      expect(outcome.line).toContain('cannot be undone');
      expect(host.writes).toEqual([]);
    });

    it('deletes only once the user allowed it', async () => {
      const host = hostOf({ comments: [], threads: [] });
      const outcome = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
        isConfirmed: true,
      });
      expect(outcome.kind).toBe('done');
      expect(host.writes).toEqual(['delete:release-2.4']);
    });

    it('is refused while an open pull request uses the branch as its base', async () => {
      const host = hostOf({
        comments: [],
        threads: [],
        open: [{ number: 41, head: 'ak/export', base: 'release-2.4' }],
      });
      const outcome = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
        isConfirmed: true,
      });
      expect(outcome.kind).toBe('failed');
      expect(outcome.line).toContain('#41');
      expect(outcome.line).toContain('Retarget it first');
      expect(host.writes).toEqual([]);
    });

    it('is refused while an open pull request uses the branch as its head', async () => {
      const host = hostOf({
        comments: [],
        threads: [],
        open: [{ number: 42, head: 'release-2.4', base: 'main' }],
      });
      const outcome = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
      });
      expect(outcome.kind).toBe('failed');
      expect(outcome.line).toContain('#42');
    });

    it('never deletes the default branch', async () => {
      const host = hostOf({ comments: [], threads: [], defaultBranch: 'release-2.4' });
      const outcome = await publishHostAction({
        publisher: host.publisher,
        action,
        key: keyOf({ action }),
        isConfirmed: true,
      });
      expect(outcome.kind).toBe('failed');
      expect(outcome.line).toContain('default branch');
      expect(host.writes).toEqual([]);
    });

    it('keeps the branch and reports the error when the host call fails', async () => {
      const host = hostOf({ comments: [], threads: [] });
      const outcome = await publishHostAction({
        publisher: {
          ...host.publisher,
          deleteBranch: async () => {
            throw new Error('reference does not exist');
          },
        },
        action,
        key: keyOf({ action }),
        isConfirmed: true,
      });
      expect(outcome.kind).toBe('failed');
      expect(outcome.line).toContain('reference does not exist');
    });
  });
});
