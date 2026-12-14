import { describe, expect, it } from 'vitest';
import { hostActionKeyOf, hostActionMarkerOf, type HostAction } from '@goodboy/core/auto';
import type { ReviewSourceThread } from '@goodboy/core/review-source';
import { publishHostAction, type HostPublisher } from './publishHostAction';

const THREAD_ID = 'PRRT_kwDOledger1';

type HostParams = {
  readonly comments: Array<string>;
  readonly threads: Array<ReviewSourceThread>;
};

const hostOf = ({ comments, threads }: HostParams) => {
  const writes: Array<string> = [];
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
});
