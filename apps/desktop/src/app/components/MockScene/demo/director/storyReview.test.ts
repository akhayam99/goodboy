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

const entryOf = () => (store.getState().sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? [])[0];

const notesOf = () => store.getState().diffComments[STORY_REVIEW_SESSION_ID] ?? [];

type CommentParams = {
  readonly body: string;
};

const comment = async ({ body }: CommentParams) => {
  await store.getState().addDiffComment(STORY_REVIEW_SESSION_ID, STORY_REVIEW.path, body, {
    side: 'new',
    lineNumber: STORY_REVIEW.line,
  });
  const threadId = entryOf()?.thread.threadId;
  if (threadId === undefined) {
    throw new Error('no comment');
  }
  return threadId;
};

const startFix = async () => {
  const threadId = await comment({ body: STORY_REVIEW.comment });
  await store.getState().spawnAgent(STORY_REVIEW_SESSION_ID, {
    kindOverride: 'resolver',
    sourceThreadIds: [threadId],
    name: 'Resolve: 1 comment',
    humanPrompt: STORY_REVIEW.comment,
  });
  return threadId;
};

const fixAndApply = async () => {
  const threadId = await startFix();
  vi.advanceTimersByTime(5000);
  await store
    .getState()
    .acceptReviewComments({ sessionId: STORY_REVIEW_SESSION_ID, threadIds: [threadId] });
};

describe('the review checkpoint', () => {
  it('starts with a pull request dana-r opened and no comment on it', () => {
    expect(notesOf()).toEqual([]);
    expect(entryOf()).toBeUndefined();
    const github = store.getState().sessionGithub[STORY_REVIEW_SESSION_ID];
    expect(github?.pr?.author?.login).toBe('dana-r');
    expect(github?.detail?.comments).toEqual([]);
  });

  it('works on the line of the visitor and stops at a fix that waits', async () => {
    await startFix();
    expect(notesOf()[0]).toMatchObject({
      body: STORY_REVIEW.comment,
      filePath: STORY_REVIEW.path,
      anchor: { side: 'new', lineNumber: STORY_REVIEW.line },
    });
    expect(entryOf()?.thread.stage).toBe('working');
    vi.advanceTimersByTime(5000);
    expect(entryOf()?.thread).toMatchObject({ stage: 'proposed', replyDraft: STORY_REVIEW.reply });
    expect(entryOf()?.item.approvalState).not.toBe('accepted');
  });

  it('says that nothing starts here for any other comment', async () => {
    const threadId = await comment({ body: 'Rename this.' });
    await expect(
      store.getState().createResolveBatch({
        sessionId: STORY_REVIEW_SESSION_ID,
        threadIds: [threadId],
        launchChoice: { provider: null, model: null, effort: null, commitStyle: null, hint: null },
      }),
    ).rejects.toThrow('In the app, an agent starts on it at once.');
    expect(entryOf()?.thread.stage).toBe('new');
  });

  it('applies the fix on the branch and pushes nothing', async () => {
    await fixAndApply();
    expect(entryOf()?.item.approvalState).toBe('accepted');
    expect(requestOf()).toMatchObject({ state: 'open', reviewDecision: 'review_required' });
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
  it('lets nadia-p approve only when the push lands', async () => {
    await fixAndApply();
    expect(requestOf()).toMatchObject({ state: 'open', reviewDecision: 'review_required' });

    expect((await push()).ok).toBe(true);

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
    expect(requestOf()?.reviewDecision).toBe('review_required');
  });
});
