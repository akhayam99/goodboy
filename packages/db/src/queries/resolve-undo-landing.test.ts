import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type ResolveQueueItem, type ResolveThread, type SessionId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import type { Database } from '../client';
import { listResolveThreads, upsertResolveThread } from './resolve-thread';
import {
  finalizeResolveCandidateIntegration,
  insertResolveCandidate,
  insertResolveCandidateItem,
  listResolveCandidateItems,
  listResolveCandidates,
} from './resolve-candidate';
import {
  insertResolveQueueItem,
  listResolveQueueItems,
  markResolveQueueItemDelivered,
} from './resolve-queue-item';
import { insertDiffComment, listDiffCommentsForSession, resolveDiffComment } from './diff-comment';
import { undoResolveLanding } from './resolve-undo-landing';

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

const land = async (): Promise<ResolveThread> => {
  await insertDiffComment(db, 'note', sessionId, 'src/ledger.ts', 'Say which event failed');
  await finalizeResolveCandidateIntegration({
    db,
    candidateId: 'candidate',
    integratedSha: '4c1d2e3',
    approvals: [{ queueItemId: 'item', revision: 2, replyHash: 'hash' }],
  });
  const row = await stored();
  await upsertResolveThread({
    db,
    row: { ...row, state: 'closed', stage: 'resolved', closedAt: 5, closedSource: 'goodboy' },
    expectedRevision: row.revision,
  });
  await markResolveQueueItemDelivered({ db, sessionId, itemId: 'item', deliveredAt: 5 });
  await resolveDiffComment(db, 'note');
  return stored();
};

type UndoParams = {
  readonly closed: ResolveThread;
  readonly expectedRevision: number;
};

const undo = ({ closed, expectedRevision }: UndoParams): Promise<boolean> =>
  undoResolveLanding({
    db,
    candidates: [
      {
        candidateId: 'candidate',
        threads: [
          {
            row: {
              ...closed,
              state: 'fixed',
              stage: 'proposed',
              closedAt: null,
              closedSource: null,
            },
            expectedRevision,
            itemId: 'item',
            noteId: 'note',
          },
        ],
      },
    ],
  });

describe('taking an applied fix back', () => {
  it('makes the fix ready again and its comment open, on one revision an Apply accepts', async () => {
    const closed = await land();

    expect(await undo({ closed, expectedRevision: closed.revision })).toBe(true);

    const row = await stored();
    expect(row).toMatchObject({ state: 'fixed', stage: 'proposed', closedAt: null });
    const [candidate] = await listResolveCandidates({ db, sessionId });
    expect(candidate).toMatchObject({ state: 'ready', integratedSha: null });
    const [entry] = await listResolveQueueItems({ db, sessionId });
    expect(entry?.item).toMatchObject({
      approvalState: 'none',
      integratedSha: null,
      deliveredAt: null,
      candidateRevision: row.revision,
    });
    expect(await listResolveCandidateItems({ db, candidateId: 'candidate' })).toEqual([
      { candidateId: 'candidate', queueItemId: 'item', itemRevision: row.revision },
    ]);
    const [note] = await listDiffCommentsForSession(db, sessionId);
    expect(note).toMatchObject({ status: 'open' });
    expect(note?.resolvedAt).toBeUndefined();
  });

  it('writes nothing when the comment changed in another window', async () => {
    const closed = await land();

    expect(await undo({ closed, expectedRevision: closed.revision - 1 })).toBe(false);

    expect((await stored()).state).toBe('closed');
    const [candidate] = await listResolveCandidates({ db, sessionId });
    expect(candidate?.state).toBe('integrated');
    const [note] = await listDiffCommentsForSession(db, sessionId);
    expect(note?.status).toBe('resolved');
  });
});
