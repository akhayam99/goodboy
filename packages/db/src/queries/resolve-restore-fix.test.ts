import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type ResolveQueueItem, type ResolveThread, type SessionId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import type { Database } from '../client';
import { listResolveThreads, upsertResolveThread } from './resolve-thread';
import {
  insertResolveCandidate,
  insertResolveCandidateItem,
  listResolveCandidateItems,
  listResolveCandidates,
} from './resolve-candidate';
import { insertResolveQueueItem, listResolveQueueItems } from './resolve-queue-item';
import { discardResolveFix } from './resolve-discard';
import { restoreResolveFix } from './resolve-restore-fix';

const sessionId = brandId<SessionId>({ value: 'session' });
const thread: ResolveThread = {
  id: 'row',
  sessionId,
  projectId: null,
  prNumber: 318,
  threadId: 'thread',
  originKind: 'review_comment',
  diffCommentId: null,
  state: 'fixed',
  stage: 'proposed',
  stateReason: null,
  revision: 2,
  generation: 0,
  reopenedFromThreadId: null,
  activeAttemptId: null,
  disposition: 'fix',
  replyDraft: 'Added the event id to the log line.',
  commitShas: ['90b1d57'],
  fixupOfSha: null,
  replacesSha: null,
  question: null,
  replyPostedAt: null,
  replyId: null,
  githubResolved: null,
  closedAt: null,
  closedSource: null,
  createdAt: 1,
  updatedAt: 1,
};
const item: ResolveQueueItem = {
  id: 'item',
  sessionId,
  threadId: 'thread',
  generation: 0,
  reopenedFromItemId: null,
  candidateRevision: 2,
  approvalState: 'none',
  approvedRevision: null,
  approvedReplyHash: null,
  integratedSha: null,
  deferredAt: null,
  deliveredAt: null,
  supersededAt: null,
  createdAt: 1,
  updatedAt: 1,
};
let db: Database;

const stored = async (): Promise<ResolveThread> => {
  const [row] = await listResolveThreads({ db, sessionId });
  if (row === undefined) {
    throw new Error('The thread row is missing.');
  }
  return row;
};

const discard = async (): Promise<void> => {
  const row = await stored();
  const isDiscarded = await discardResolveFix({
    db,
    candidateId: 'candidate',
    threads: [
      {
        row: {
          ...row,
          state: 'open',
          stage: 'new',
          disposition: null,
          replyDraft: null,
          commitShas: null,
        },
        expectedRevision: row.revision,
        itemId: 'item',
      },
    ],
  });
  expect(isDiscarded).toBe(true);
};

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Workspace', 'workspace', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'workspace', 'Goal', 'idle', 1, 1)",
  );
  await upsertResolveThread({ db, row: thread, expectedRevision: null });
  await insertResolveQueueItem({ db, item });
  await insertResolveCandidate({
    db,
    candidate: {
      id: 'candidate',
      sessionId,
      revision: 1,
      baseSha: 'base',
      candidateSha: '90b1d57',
      worktreePath: '/worktrees/payments-api',
      mountTarget: null,
      state: 'ready',
      integratedSha: null,
      createdAt: 1,
      updatedAt: 1,
    },
  });
  await insertResolveCandidateItem({
    db,
    item: { candidateId: 'candidate', queueItemId: 'item', itemRevision: 2 },
  });
});

describe('putting a discarded fix back', () => {
  it('makes the fix ready again with its answer, on one revision an Apply accepts', async () => {
    await discard();
    const opened = await stored();

    const isRestored = await restoreResolveFix({
      db,
      candidateId: 'candidate',
      threads: [{ row: thread, expectedRevision: opened.revision, itemId: 'item' }],
    });

    expect(isRestored).toBe(true);
    const row = await stored();
    expect(row).toMatchObject({
      state: 'fixed',
      stage: 'proposed',
      disposition: 'fix',
      replyDraft: 'Added the event id to the log line.',
      commitShas: ['90b1d57'],
    });
    expect((await listResolveCandidates({ db, sessionId })).map((entry) => entry.state)).toEqual([
      'ready',
    ]);
    const [entry] = await listResolveQueueItems({ db, sessionId });
    const [member] = await listResolveCandidateItems({ db, candidateId: 'candidate' });
    expect(entry?.item.candidateRevision).toBe(row.revision);
    expect(member?.itemRevision).toBe(row.revision);
  });

  it('changes nothing when the comment moved on since the discard', async () => {
    await discard();
    const opened = await stored();

    const isRestored = await restoreResolveFix({
      db,
      candidateId: 'candidate',
      threads: [{ row: thread, expectedRevision: opened.revision - 1, itemId: 'item' }],
    });

    expect(isRestored).toBe(false);
    expect(await stored()).toMatchObject({ state: 'open', replyDraft: null });
    expect((await listResolveCandidates({ db, sessionId })).map((entry) => entry.state)).toEqual([
      'discarded',
    ]);
  });

  it('changes nothing when the fix was not discarded', async () => {
    const isRestored = await restoreResolveFix({
      db,
      candidateId: 'candidate',
      threads: [{ row: thread, expectedRevision: thread.revision, itemId: 'item' }],
    });

    expect(isRestored).toBe(false);
    expect((await stored()).revision).toBe(thread.revision);
  });
});
