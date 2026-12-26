// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { STORY_BRANCH } from '../../scenes/story/storyBranch';
import { STORY_REVIEW } from '../../scenes/story/storyContent';
import {
  STORY_REVIEW_MOUNT_ID,
  STORY_REVIEW_SESSION_ID,
  STORY_REVIEW_THREAD,
  seedStoryReview,
} from '../../scenes/story/storyReviewSeed';
import { demoRuns } from './demoRunRegistry';
import { installStoryReview } from './installStoryReview';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
  });
  Reflect.set(window, '__TAURI_INTERNALS__', internals);
  seedStoryReview();
  installStoryReview({ store });
});

afterEach(() => {
  demoRuns.cancelAll();
  vi.useRealTimers();
  Reflect.deleteProperty(window, '__TAURI_INTERNALS__');
});

const entryOf = () =>
  (store.getState().sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? []).find(
    (entry) => entry.thread.threadId === STORY_REVIEW_THREAD,
  );

const fixAndApply = async () => {
  await store.getState().spawnAgent(STORY_REVIEW_SESSION_ID, {
    kindOverride: 'resolver',
    sourceThreadIds: [STORY_REVIEW_THREAD],
    name: 'Resolve: 1 review comment',
    humanPrompt: 'Fix this review comment.',
  });
  vi.advanceTimersByTime(5000);
  const entry = entryOf();
  if (entry === undefined) {
    throw new Error('no comment');
  }
  await store.getState().acceptResolveQueueItem({
    sessionId: STORY_REVIEW_SESSION_ID,
    itemId: entry.item.id,
    revision: entry.item.candidateRevision,
    reply: entry.thread.replyDraft ?? '',
  });
};

describe('the review checkpoint', () => {
  it('shows one comment from nadia-p on a pull request dana-r opened', () => {
    const queue = store.getState().sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? [];
    expect(queue).toHaveLength(1);
    expect(store.getState().sessionGithub[STORY_REVIEW_SESSION_ID]?.pr?.author?.login).toBe(
      'dana-r',
    );
    const comments =
      store.getState().sessionGithub[STORY_REVIEW_SESSION_ID]?.detail?.comments ?? [];
    expect(comments.map((comment) => comment.body)).toEqual([STORY_REVIEW.comment]);
    expect(entryOf()?.thread.stage).toBe('new');
  });

  it('adds the test and drafts the reply, then opens the comment to apply it', async () => {
    await store.getState().spawnAgent(STORY_REVIEW_SESSION_ID, {
      kindOverride: 'resolver',
      sourceThreadIds: [STORY_REVIEW_THREAD],
      name: 'Resolve: 1 review comment',
      humanPrompt: 'Fix this review comment.',
    });
    expect(entryOf()?.thread.stage).toBe('working');
    expect(store.getState().drawer).toMatchObject({
      kind: 'conversation',
      payload: { threadId: STORY_REVIEW_THREAD },
    });
    const opened = store.getState().drawer;
    vi.advanceTimersByTime(5000);
    expect(entryOf()?.thread).toMatchObject({ stage: 'proposed', replyDraft: STORY_REVIEW.reply });
    expect(store.getState().drawer).toBe(opened);
  });

  it('applies the fix locally and leaves the host thread open', async () => {
    await fixAndApply();
    expect(entryOf()?.item.approvalState).toBe('accepted');
    expect(entryOf()?.thread.state).not.toBe('closed');
    expect(entryOf()?.thread.replyPostedAt).toBeNull();
    expect(store.getState().drawer).toBeNull();
  });
});

const requestOf = () => store.getState().sessionGithub[STORY_REVIEW_SESSION_ID]?.pr ?? null;

const push = async () => {
  const pushed = store.getState().pushBranch({
    sessionId: STORY_REVIEW_SESSION_ID,
    mountId: STORY_REVIEW_MOUNT_ID,
    mode: 'plain',
  });
  await vi.advanceTimersByTimeAsync(1500);
  return pushed;
};

const internals = { invoke: async (_command: string, _args: unknown): Promise<unknown> => null };

const armAutoMerge = () =>
  internals.invoke('gh_run', { args: ['pr', 'merge', '318', '--auto', '--squash'] });

const cleanUp = () =>
  store.getState().runAfterMergeCleanup({
    sessionId: STORY_REVIEW_SESSION_ID,
    mountId: STORY_REVIEW_MOUNT_ID,
    expectedBranch: STORY_BRANCH,
    isRequested: true,
  });

const mountsOf = () => store.getState().sessionProjectMounts[STORY_REVIEW_SESSION_ID] ?? [];

describe('from the fix to a clean Mac', () => {
  it('answers and closes the comment only when the push lands', async () => {
    await fixAndApply();
    expect(entryOf()?.thread.replyPostedAt).toBeNull();
    expect(requestOf()).toMatchObject({ state: 'open', reviewDecision: 'review_required' });

    expect((await push()).ok).toBe(true);

    expect(entryOf()?.thread).toMatchObject({ state: 'closed', stage: 'resolved' });
    expect(requestOf()).toMatchObject({
      state: 'open',
      reviewDecision: 'approved',
      checks: 'pending',
    });
  });

  it('merges by itself after auto-merge is on, never before', async () => {
    await fixAndApply();
    await push();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(requestOf()?.state).toBe('open');

    await armAutoMerge();
    await vi.advanceTimersByTimeAsync(300);
    expect(requestOf()).toMatchObject({ state: 'open', isAutoMerge: true });
    await vi.advanceTimersByTimeAsync(2400);

    expect(requestOf()?.state).toBe('merged');
  });

  it('keeps the folder until the last press, and Undo brings it back', async () => {
    await fixAndApply();
    await push();
    expect(await cleanUp()).toEqual({ kind: 'skipped' });
    await armAutoMerge();
    await vi.advanceTimersByTimeAsync(2700);
    expect(mountsOf()).toHaveLength(1);

    const deleting = cleanUp();
    await vi.advanceTimersByTimeAsync(1300);

    expect(await deleting).toMatchObject({ kind: 'deleted', deleted: { branch: STORY_BRANCH } });
    expect(mountsOf()).toEqual([]);

    await store.getState().attachMount({
      sessionId: STORY_REVIEW_SESSION_ID,
      mountId: STORY_REVIEW_MOUNT_ID,
    });
    expect(mountsOf()).toHaveLength(1);
    expect(requestOf()?.state).toBe('merged');
  });

  it('pushes nothing when the demo restarts while it works', async () => {
    await fixAndApply();
    const pushed = store.getState().pushBranch({
      sessionId: STORY_REVIEW_SESSION_ID,
      mountId: STORY_REVIEW_MOUNT_ID,
      mode: 'plain',
    });
    await vi.advanceTimersByTimeAsync(700);
    demoRuns.cancelAll();
    await vi.advanceTimersByTimeAsync(1000);

    expect((await pushed).ok).toBe(false);
    expect(entryOf()?.thread.state).not.toBe('closed');
  });
});
