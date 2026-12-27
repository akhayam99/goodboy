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
  finalizeResolveCandidateIntegration,
  getSetting,
  insertDiffComment,
  insertResolveCandidate,
  insertResolveCandidateItem,
  insertResolveQueueItem,
  listResolveCandidates,
  listResolveQueueItems,
  listResolveThreads,
  resolveDiffComment,
  setSetting,
  upsertResolveThread,
  type Database,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type MountId,
  type ProjectId,
  type ResolveQueueItem,
  type ResolveThread,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../storyHarness';

const sessionId = brandId<SessionId>({ value: 'session' });
const WORKTREE = '/repo/payments-api';
const mountId = brandId<MountId>({ value: 'mount-payments' });
const MOUNT: SessionProjectMount = {
  mountId,
  sessionId,
  projectId: brandId<ProjectId>({ value: 'payments-api' }),
  mountName: 'payments-api',
  worktreePath: WORKTREE,
  lastWorktreePath: WORKTREE,
  repoRoot: '/repo/payments-api',
  branch: 'hl/retry-cap',
  baseBranch: null,
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
};

const thread: ResolveThread = {
  id: 'thread-row',
  sessionId,
  projectId: null,
  prNumber: null,
  threadId: 'note:1',
  originKind: 'diff_comment',
  diffCommentId: 'note-1',
  state: 'fixed',
  stage: 'proposed',
  stateReason: null,
  revision: 2,
  generation: 0,
  reopenedFromThreadId: null,
  activeAttemptId: null,
  disposition: 'fix',
  replyDraft: 'Fixed in 90b1d57.',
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
  threadId: 'note:1',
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

const landFix = async (): Promise<void> => {
  await insertDiffComment(db, 'note-1', sessionId, 'src/ledger.ts', 'Say which event failed');
  await upsertResolveThread({ db, row: thread, expectedRevision: null });
  await insertResolveQueueItem({ db, item });
  await insertResolveCandidate({
    db,
    candidate: {
      id: 'candidate',
      sessionId,
      revision: 1,
      baseSha: 'base-sha',
      candidateSha: '90b1d57',
      worktreePath: WORKTREE,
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
  await finalizeResolveCandidateIntegration({
    db,
    candidateId: 'candidate',
    integratedSha: '4c1d2e3',
    approvals: [{ queueItemId: 'item', revision: 2, replyHash: 'hash' }],
  });
  await setSetting(
    db,
    'resolve.landing_record.candidate',
    JSON.stringify({ landedWith: 'candidate', commitShas: { 'note:1': ['90b1d57'] } }),
  );
  await upsertResolveThread({
    db,
    row: {
      ...thread,
      state: 'closed',
      stage: 'resolved',
      commitShas: ['4c1d2e3'],
      closedAt: 5,
      closedSource: 'goodboy',
    },
    expectedRevision: 2,
  });
  await resolveDiffComment(db, 'note-1');
};

const undo = (): Promise<void> =>
  useAppStore.getState().undoAppliedFix({ sessionId, threadId: 'note:1' });

const candidateState = async (): Promise<string | undefined> =>
  (await listResolveCandidates({ db, sessionId }))[0]?.state;

beforeEach(async () => {
  await resetStoryStore();
  db = await openStorySqlite();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('workspace', 'Workspace', 'workspace', 1, 1)",
  );
  await db.execute(
    "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('session', 'workspace', 'Goal', 'idle', 1, 1)",
  );
  await landFix();
});

describe('taking an applied fix back', () => {
  it('puts the lines back and makes the fix ready again on its open comment', async () => {
    stubStoryInvoke({
      worktree_undo_candidate: { kind: 'done', outcome: { kind: 'undone' } },
      worktree_candidate_landings: {},
    });

    await undo();

    const [row] = await listResolveThreads({ db, sessionId });
    expect(row).toMatchObject({ state: 'fixed', stage: 'proposed', commitShas: ['90b1d57'] });
    const [entry] = await listResolveQueueItems({ db, sessionId });
    expect(entry?.item).toMatchObject({
      approvalState: 'none',
      integratedSha: null,
      candidateRevision: row?.revision,
    });
    expect(await candidateState()).toBe('ready');
    expect(await getSetting(db, 'resolve.landing_record.candidate')).toBeNull();
    const state = useAppStore.getState();
    expect(state.diffComments[sessionId]?.[0]?.status).toBe('open');
    expect(state.sessionResolveCandidates[sessionId]?.[0]?.candidate.state).toBe('ready');
  });

  it.each([
    ['changedSince', 'You changed these lines after the fix, so Undo would lose them.'],
    ['committedSince', "The fix is part of a later commit now, so Undo can't take it out."],
    ['online', "The fix is already online, so Undo can't take it back."],
  ])('says why when git refuses with %s, and keeps the fix applied', async (kind, reason) => {
    stubStoryInvoke({
      worktree_undo_candidate: { kind: 'done', outcome: { kind } },
      worktree_candidate_landings: {},
    });

    await expect(undo()).rejects.toThrow(reason);

    expect(await candidateState()).toBe('integrated');
    expect((await listResolveThreads({ db, sessionId }))[0]?.state).toBe('closed');
  });

  it('names the agent that writes in the folder and changes nothing', async () => {
    const agentId = brandId<AgentId>({ value: 'agent-1' });
    useAppStore.setState({
      sessionPhaseRuns: {
        [sessionId]: [anAgent({ id: agentId, sessionId, name: 'The Implementer' })],
      },
    });
    stubStoryInvoke({ worktree_undo_candidate: { kind: 'busy', holder: agentId } });

    await expect(undo()).rejects.toThrow('The Implementer works in this folder. Stop it or wait.');

    expect(await candidateState()).toBe('integrated');
  });

  it('never asks git while an ordinary agent runs in the folder of the fix', async () => {
    const undoCandidate = vi.fn();
    stubStoryInvoke({ worktree_undo_candidate: undoCandidate });
    const agentId = brandId<AgentId>({ value: 'agent-1' });
    useAppStore.setState({
      sessionProjectMounts: {
        [sessionId]: [MOUNT],
      },
      sessionPhaseRuns: {
        [sessionId]: [
          {
            ...anAgent({
              id: agentId,
              sessionId,
              name: 'The Implementer',
              status: 'running',
              kind: 'implementer',
            }),
            mountId,
          },
        ],
      },
    });

    await expect(undo()).rejects.toMatchObject({
      message: 'The Implementer works in this folder. Stop it or wait.',
      writer: { sessionId, agentId, name: 'The Implementer' },
    });

    expect(undoCandidate).not.toHaveBeenCalled();
    expect(await candidateState()).toBe('integrated');
  });

  it('says what is left when the comment cannot be saved, and a second Undo finishes it', async () => {
    const undoCandidate = vi.fn(() => ({ kind: 'done', outcome: { kind: 'undone' } }));
    stubStoryInvoke({
      worktree_undo_candidate: undoCandidate,
      worktree_candidate_landings: { candidate: 'commit' },
    });
    const transaction = vi
      .spyOn(db, 'transaction')
      .mockRejectedValueOnce(new Error('database is locked'));

    await expect(undo()).rejects.toThrow(
      "The lines of the fix are out, but the comment couldn't be saved. Press Undo again.",
    );
    expect(await candidateState()).toBe('integrated');
    expect(await getSetting(db, 'resolve.landing_record.candidate')).not.toBeNull();
    expect(useAppStore.getState().sessionResolveCandidates[sessionId]?.[0]?.undo).toBe('commit');

    await undo();
    transaction.mockRestore();
    expect(undoCandidate).toHaveBeenCalledTimes(2);
    expect(await candidateState()).toBe('ready');
    expect((await listResolveThreads({ db, sessionId }))[0]?.stage).toBe('proposed');
    expect(await getSetting(db, 'resolve.landing_record.candidate')).toBeNull();
  });
});
