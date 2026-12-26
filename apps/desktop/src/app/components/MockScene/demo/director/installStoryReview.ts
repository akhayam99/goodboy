import { refreshWorktreeStatuses } from '../../../../../store/runtime/worktreeStatuses/cache';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import type { AppStore } from '../../../../../store/store';
import { MOUNT_TARGET } from '../../scenes/resolveSeed';
import {
  STORY_REVIEW_MOUNT_ID,
  STORY_REVIEW_SESSION_ID,
  STORY_REVIEW_THREAD,
} from '../../scenes/story/storyReviewSeed';
import { addDemoOverlay } from './addDemoOverlay';
import type { DirectorStore } from './directorTypes';
import { installResolveActions } from './installResolveActions';
import { openStoryPushConfirm } from './openStoryPushConfirm';
import { storyRebasedRunOf, storyReviewStatusOf, type StoryGitPhase } from './storyReviewGit';
import { waitDemoMs } from './waitDemoMs';

const REFRESH_DELAYS_MS = [0, 600, 1800] as const;
const GIT_WORK_MS = 1500;

type Params = {
  readonly store: DirectorStore;
};

type StateParams = {
  readonly state: AppStore;
};

const isWorkingOf = ({ state }: StateParams): boolean =>
  (state.sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? []).some(
    (entry) => entry.thread.stage === 'working',
  );

const acceptedCountOf = ({ state }: StateParams): number =>
  (state.sessionResolveQueueItems[STORY_REVIEW_SESSION_ID] ?? []).filter(
    (entry) => entry.item.approvalState === 'accepted',
  ).length;

export const installStoryReview = ({ store }: Params): void => {
  installResolveActions({ store });
  let phase: StoryGitPhase = 'behind';
  addDemoOverlay({
    answers: {
      get worktree_status() {
        return storyReviewStatusOf({ phase });
      },
    },
  });
  const refresh = (): void => {
    void refreshWorktreeStatuses({ worktreePaths: [MOUNT_TARGET.worktreePath] });
  };
  for (const delayMs of REFRESH_DELAYS_MS) {
    window.setTimeout(refresh, delayMs);
  }
  const recordRebase = (): void => {
    phase = 'rebased';
    store.setState((current) => ({
      historyRuns: {
        ...current.historyRuns,
        [STORY_REVIEW_MOUNT_ID]: storyRebasedRunOf({
          sessionId: STORY_REVIEW_SESSION_ID,
          mountId: STORY_REVIEW_MOUNT_ID,
        }),
      },
    }));
  };
  const rebaseBranch = (async () => {
    if (!(await waitDemoMs({ ms: GIT_WORK_MS }))) {
      return 'stopped';
    }
    recordRebase();
    openStoryPushConfirm();
    return 'rebased';
  }) satisfies AppStore['rebaseBranch'];
  const pushBranch = (async ({ sessionId }) => {
    if (!(await waitDemoMs({ ms: GIT_WORK_MS }))) {
      return { ok: false, error: 'The demo was restarted.', reason: 'failed' };
    }
    phase = 'pushed';
    const { publicationId } = await store
      .getState()
      .preparePublication({ sessionId, mountId: STORY_REVIEW_MOUNT_ID });
    if (publicationId !== null) {
      await store.getState().publishConversations({ sessionId, publicationId });
    }
    return { ok: true };
  }) satisfies AppStore['pushBranch'];
  store.setState({ rebaseBranch, pushBranch });
  store.subscribe((state, previous) => {
    if (isWorkingOf({ state }) && !isWorkingOf({ state: previous })) {
      state.openDrawer({
        kind: 'conversation',
        sessionId: STORY_REVIEW_SESSION_ID,
        payload: { threadId: STORY_REVIEW_THREAD },
      });
    }
    const accepted = acceptedCountOf({ state });
    if (accepted > acceptedCountOf({ state: previous })) {
      state.closeDrawer();
      recordRebase();
      refresh();
      state.navigate({
        to: branchPlace({
          sessionId: STORY_REVIEW_SESSION_ID,
          mountPath: MOUNT_TARGET.worktreePath,
          tab: 'comments',
        }),
      });
      openStoryPushConfirm();
    }
  });
};
