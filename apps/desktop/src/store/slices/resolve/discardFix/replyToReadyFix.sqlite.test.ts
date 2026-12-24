// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  insertResolveCandidate,
  insertResolveCandidateItem,
  insertResolveQueueItem,
  listResolveCandidateItems,
  listResolveCandidates,
  listResolveQueueItems,
  listResolveThreads,
  upsertResolveThread,
  type Database,
} from '@goodboy/db';
import { brandId, type ResolveQueueItem, type ResolveThread, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../storyHarness';
import { DISCARD_FIX_ERROR } from './discardFixError';
import { replyToReadyFix } from './replyToReadyFix';

type StartParams = Parameters<Parameters<typeof replyToReadyFix>[0]['start']>[0];

type ReplyParams = {
  readonly start: (params: StartParams) => Promise<void>;
};

type SeedParams = {
  readonly id: string;
  readonly threadId: string;
};

const sessionId = brandId<SessionId>({ value: 'session' });
const ANSWER = 'Added one warn line with the event id before the rethrow.';

const thread: ResolveThread = {
  id: 'thread-row',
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
  replyDraft: ANSWER,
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
let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const seedMember = async ({ id, threadId }: SeedParams): Promise<void> => {
  const row = { ...thread, id: `${threadId}-row`, threadId };
  await upsertResolveThread({ db, row, expectedRevision: null });
  await insertResolveQueueItem({ db, item: { ...item, id, threadId } });
  await insertResolveCandidateItem({
    db,
    item: { candidateId: 'candidate', queueItemId: id, itemRevision: 2 },
  });
};

const syncStore = async (): Promise<void> => {
  useAppStore.setState({
    sessionResolveThreads: { [sessionId]: await listResolveThreads({ db, sessionId }) },
    sessionResolveQueueItems: { [sessionId]: await listResolveQueueItems({ db, sessionId }) },
  });
};

const reply = ({ start }: ReplyParams): Promise<void> =>
  replyToReadyFix({
    set: useAppStore.setState,
    get: useAppStore.getState,
    sessionId,
    threadId: 'thread',
    serialize: ({ run }) => run(),
    start,
  });

const storedThreads = (): Promise<ReadonlyArray<ResolveThread>> =>
  listResolveThreads({ db, sessionId });

const candidateStates = async (): Promise<ReadonlyArray<string>> =>
  (await listResolveCandidates({ db, sessionId })).map((candidate) => candidate.state);

beforeEach(async () => {
  await resetStoryStore();
  db = await openStorySqlite();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Workspace', 'workspace', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'workspace', 'Goal', 'idle', 1, 1)",
  );
  await insertResolveCandidate({
    db,
    candidate: {
      id: 'candidate',
      sessionId,
      revision: 1,
      baseSha: 'base-sha',
      candidateSha: '90b1d57',
      worktreePath: '/repo/payments-api',
      mountTarget: null,
      state: 'ready',
      integratedSha: null,
      createdAt: 1,
      updatedAt: 1,
    },
  });
  await seedMember({ id: 'item', threadId: 'thread' });
  await syncStore();
});

describe('replying on a comment whose fix is ready', () => {
  it('lets the old fix go once the same agent has started, and hands it the old answer', async () => {
    const start = vi.fn(async (_params: StartParams) => undefined);

    await reply({ start });

    expect(await candidateStates()).toEqual(['discarded']);
    expect((await storedThreads()).map((row) => [row.state, row.replyDraft])).toEqual([
      ['open', null],
    ]);
    const [started] = start.mock.calls[0] ?? [];
    expect(started?.threadIds).toEqual(['thread']);
    expect(started?.rows.map((row) => row.thread.replyDraft)).toEqual([ANSWER]);
  });

  it('keeps the fix, ready to apply, when the agent does not start', async () => {
    const start = vi.fn(async (_params: StartParams) => {
      throw new Error('The fix run did not start');
    });

    await expect(reply({ start })).rejects.toThrow('The fix run did not start');

    expect(await candidateStates()).toEqual(['ready']);
    const [row] = await storedThreads();
    expect(row).toMatchObject({
      state: 'fixed',
      stage: 'proposed',
      disposition: 'fix',
      replyDraft: ANSWER,
      commitShas: ['90b1d57'],
    });
    const [entry] = await listResolveQueueItems({ db, sessionId });
    const [member] = await listResolveCandidateItems({ db, candidateId: 'candidate' });
    expect(entry?.item.candidateRevision).toBe(row?.revision);
    expect(member?.itemRevision).toBe(row?.revision);
    const shown = useAppStore.getState();
    expect(
      (shown.sessionResolveCandidates[sessionId] ?? []).map((held) => held.candidate.state),
    ).toEqual(['ready']);
    expect((shown.sessionResolveThreads[sessionId] ?? []).map((held) => held.stage)).toEqual([
      'proposed',
    ]);
  });

  it('leaves a comment another window moved on while the agent was starting', async () => {
    const start = vi.fn(async (_params: StartParams) => {
      const [opened] = await storedThreads();
      if (opened === undefined) {
        throw new Error('The comment is gone');
      }
      await upsertResolveThread({
        db,
        row: { ...opened, stage: 'working', activeAttemptId: 'attempt-newer' },
        expectedRevision: opened.revision,
      });
      throw new Error('The fix run did not start');
    });

    await expect(reply({ start })).rejects.toThrow(DISCARD_FIX_ERROR.notRestored);

    const [row] = await storedThreads();
    expect(row).toMatchObject({
      state: 'open',
      stage: 'working',
      activeAttemptId: 'attempt-newer',
      replyDraft: null,
    });
    expect(await candidateStates()).toEqual(['discarded']);
    expect(
      (useAppStore.getState().sessionResolveThreads[sessionId] ?? []).map((held) => held.stage),
    ).toEqual(['working']);
  });

  it('sends the agent back on every comment a shared fix answers', async () => {
    await seedMember({ id: 'item-2', threadId: 'thread-2' });
    await syncStore();
    const start = vi.fn(async (_params: StartParams) => {
      throw new Error('offline');
    });

    await expect(reply({ start })).rejects.toThrow('offline');

    expect(start.mock.calls[0]?.[0].threadIds).toEqual(['thread', 'thread-2']);
    expect((await storedThreads()).map((row) => row.stage)).toEqual(['proposed', 'proposed']);
    expect(await candidateStates()).toEqual(['ready']);
  });

  it('starts nothing when the comment has no ready fix', async () => {
    await db.execute("UPDATE resolve_candidates SET state = 'discarded'");
    const start = vi.fn(async (_params: StartParams) => undefined);

    await expect(reply({ start })).rejects.toThrow(DISCARD_FIX_ERROR.noReadyFix);

    expect(start).not.toHaveBeenCalled();
  });
});
