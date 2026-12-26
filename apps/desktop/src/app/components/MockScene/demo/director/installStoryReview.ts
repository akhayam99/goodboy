import { refreshWorktreeStatuses } from '../../../../../store/runtime/worktreeStatuses/cache';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import type { AppStore } from '../../../../../store/store';
import { MOUNT_TARGET } from '../../scenes/resolveSeed';
import type { StoryBranchPhase } from '../../scenes/story/storyBranchPhase';
import { showStoryBranch } from '../../scenes/story/storyBranchWorld';
import { storyDiffOf } from '../../scenes/story/storyDiffOf';
import { typeStoryComment } from '../../scenes/story/typeStoryComment';
import { storyDeletedBranch } from '../../scenes/story/storyDeletedBranch';
import { storyMountView } from '../../scenes/story/storyMountView';
import { STORY_REVIEW_MOUNT_ID, STORY_REVIEW_SESSION_ID } from '../../scenes/story/storyReviewSeed';
import { addDemoOverlay } from './addDemoOverlay';
import { createStoryComments } from './createStoryComments';
import type { DirectorStore } from './directorTypes';
import { installResolveActions } from './installResolveActions';
import { scheduleCues } from './scheduleCues';
import { storyCommitsOf } from './storyCommitsOf';
import { storyGhAnswerOf } from './storyGhAnswerOf';
import { storyReviewStatusOf } from './storyReviewGit';
import { waitDemoMs } from './waitDemoMs';

const REFRESH_DELAYS_MS = [0, 600, 1800] as const;
const GIT_WORK_MS = 1500;
const DELETE_MS = 1300;
const BOX_POLL_MS = 200;
const ARMED_AT_MS = 200;
const MERGED_AT_MS = 2600;
const FOLDER_BYTES = 432_013_312;

type Params = {
  readonly store: DirectorStore;
};

type StateParams = {
  readonly state: AppStore;
};

type PhaseParams = {
  readonly phase: StoryBranchPhase;
};

type PayloadParams = {
  readonly payload: unknown;
};

const acceptedCountOf = ({ state }: StateParams): number =>
  (state.sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? []).filter(
    (entry) => entry.item.approvalState === 'accepted',
  ).length;

export const installStoryReview = ({ store }: Params): void => {
  installResolveActions({ store });
  let phase: StoryBranchPhase = 'asked';
  const refresh = (): void => {
    void refreshWorktreeStatuses({ worktreePaths: [MOUNT_TARGET.worktreePath] });
  };
  const enter = ({ phase: next }: PhaseParams): void => {
    phase = next;
    showStoryBranch({ phase });
    refresh();
    if (phase !== 'clean') {
      void store.getState().loadHistoryDraft({
        sessionId: STORY_REVIEW_SESSION_ID,
        mountId: STORY_REVIEW_MOUNT_ID,
      });
    }
  };
  const mergeByItself = (): void => {
    scheduleCues({
      store,
      now: () => nowIso({}),
      cues: [
        { atMs: ARMED_AT_MS, apply: () => enter({ phase: 'armed' }) },
        { atMs: MERGED_AT_MS, apply: () => enter({ phase: 'merged' }) },
      ],
    });
  };
  const comments = createStoryComments();
  const answerGh = ({ payload }: PayloadParams): unknown =>
    storyGhAnswerOf({ payload, comments, onAutoMerge: mergeByItself });
  addDemoOverlay({
    answers: {
      get worktree_diff() {
        return storyDiffOf({ phase });
      },
      get worktree_status() {
        return storyReviewStatusOf({ phase });
      },
      get worktree_commits() {
        return storyCommitsOf({ phase });
      },
      history_origin_ahead: { originSha: null, commits: [] },
      worktree_directory_size: { sizeBytes: FOLDER_BYTES, isPartial: false },
      gh_run: answerGh,
    },
  });
  for (const delayMs of REFRESH_DELAYS_MS) {
    window.setTimeout(refresh, delayMs);
  }
  const closeComments = store.getState().publishConversations;
  const publishConversations = (async (input) => {
    if (!(await waitDemoMs({ ms: GIT_WORK_MS }))) {
      throw new Error('The demo was restarted.');
    }
    const result = await closeComments(input);
    enter({ phase: 'pushed' });
    return result;
  }) satisfies AppStore['publishConversations'];
  const pushBranch = (async ({ sessionId }) => {
    if (phase !== 'fixed' || sessionId !== STORY_REVIEW_SESSION_ID) {
      return { ok: false, error: 'There is nothing to push.', reason: 'failed' };
    }
    if (!(await waitDemoMs({ ms: GIT_WORK_MS }))) {
      return { ok: false, error: 'The demo was restarted.', reason: 'failed' };
    }
    enter({ phase: 'pushed' });
    return { ok: true };
  }) satisfies AppStore['pushBranch'];
  const runAfterMergeCleanup = (async () => {
    if (phase !== 'merged' || !(await waitDemoMs({ ms: DELETE_MS }))) {
      return { kind: 'skipped' };
    }
    enter({ phase: 'clean' });
    return { kind: 'deleted', deleted: storyDeletedBranch({ at: nowIso({}) }) };
  }) satisfies AppStore['runAfterMergeCleanup'];
  const attachMount = (async () => {
    enter({ phase: 'merged' });
    return storyMountView({ isAttached: true });
  }) satisfies AppStore['attachMount'];
  store.setState({
    publishConversations,
    pushBranch,
    runAfterMergeCleanup,
    attachMount,
    restoreDeletedBranch: async () => undefined,
    loadDeletedBranches: async () => undefined,
    refreshSessionPr: async () => undefined,
    refreshSessionPrDetail: async () => undefined,
    loadPullRequestView: async () => undefined,
  });
  const watchCommentBox = (): void => {
    scheduleCues({
      store,
      now: () => nowIso({}),
      cues: [
        {
          atMs: BOX_POLL_MS,
          apply: ({ store: { getState } }) => {
            if ((getState().diffComments[STORY_REVIEW_SESSION_ID] ?? []).length > 0) {
              return;
            }
            typeStoryComment({ root: document });
            watchCommentBox();
          },
        },
      ],
    });
  };
  watchCommentBox();
  showStoryBranch({ phase });
  store.subscribe((state, previous) => {
    if (acceptedCountOf({ state }) > acceptedCountOf({ state: previous })) {
      enter({ phase: 'fixed' });
      state.navigate({
        to: branchPlace({
          sessionId: STORY_REVIEW_SESSION_ID,
          mountPath: MOUNT_TARGET.worktreePath,
          tab: 'pr',
        }),
      });
    }
  });
};
