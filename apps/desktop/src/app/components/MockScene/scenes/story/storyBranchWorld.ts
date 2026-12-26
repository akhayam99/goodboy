import type {
  PrCheckRun,
  PrReview,
  PrReviewRequest,
  PullRequestReviewer,
  PullRequestState,
} from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { applyMountGithub } from '../../../../../store/slices/github/mountGithub';
import type { AppStore } from '../../../../../store/store';
import { FIX_RUN_MOUNT, SESSION, SESSION_ID } from '../resolveSeed';
import { STORY_BRANCH_PHASES, type StoryBranchPhase } from './storyBranchPhase';
import { STORY_CHECK_COUNT, storyChecksOf } from './storyChecksOf';
import { STORY_REVIEW } from './storyContent';
import { storyDeletedBranch } from './storyDeletedBranch';
import { storyMountView } from './storyMountView';

type PhaseParams = {
  readonly phase: StoryBranchPhase;
};

type ReachedParams = PhaseParams & {
  readonly by: StoryBranchPhase;
};

const MOUNT_ID = FIX_RUN_MOUNT.mountId;
const MOUNT = { ...FIX_RUN_MOUNT, baseBranch: 'main' };
const HEADS = { reviewed: 'a41c9e2b7d3', fixed: 'c7d20f4e915' } as const;
const REQUEST: PrReviewRequest = {
  login: STORY_REVIEW.reviewer,
  avatarUrl: null,
  kind: 'user',
};
const REVIEWER = { login: STORY_REVIEW.reviewer, name: null, avatarUrl: null };

const PASSED: Readonly<Record<StoryBranchPhase, number>> = {
  asked: STORY_CHECK_COUNT,
  fixed: STORY_CHECK_COUNT,
  pushed: 3,
  armed: 4,
  merged: STORY_CHECK_COUNT,
  clean: STORY_CHECK_COUNT,
};

const hasReached = ({ phase, by }: ReachedParams): boolean =>
  STORY_BRANCH_PHASES.indexOf(phase) >= STORY_BRANCH_PHASES.indexOf(by);

type RequestParams = PhaseParams & {
  readonly pr: PullRequestState;
};

const requestOf = ({ phase, pr }: RequestParams): PullRequestState => {
  const isPushed = hasReached({ phase, by: 'pushed' });
  const isMerged = hasReached({ phase, by: 'merged' });
  return {
    ...pr,
    title: STORY_REVIEW.prTitle,
    state: isMerged ? 'merged' : 'open',
    isDraft: false,
    isAutoMerge: phase === 'armed',
    mergeable: true,
    checks: PASSED[phase] === STORY_CHECK_COUNT ? 'success' : 'pending',
    reviewDecision: isPushed ? 'approved' : 'review_required',
    headSha: isPushed ? HEADS.fixed : HEADS.reviewed,
    mergedAt: isMerged ? nowIso({}) : null,
  };
};

const reviewsOf = ({ phase }: PhaseParams): ReadonlyArray<PrReview> =>
  hasReached({ phase, by: 'pushed' })
    ? [
        {
          id: 'demo-story-review-approved',
          author: STORY_REVIEW.reviewer,
          authorAvatarUrl: null,
          state: 'approved',
          body: '',
          submittedAt: nowIso({}),
        },
      ]
    : [];

const reviewersOf = ({ phase }: PhaseParams): ReadonlyArray<PullRequestReviewer> => [
  { person: REVIEWER, state: hasReached({ phase, by: 'pushed' }) ? 'approved' : 'pending' },
];

type ViewsParams = PhaseParams & {
  readonly state: AppStore;
  readonly pr: PullRequestState;
  readonly runs: ReadonlyArray<PrCheckRun>;
};

const viewsOf = ({
  state,
  phase,
  pr,
  runs,
}: ViewsParams): AppStore['pullRequestViews'][typeof SESSION_ID] =>
  Object.fromEntries(
    Object.entries(state.pullRequestViews[SESSION_ID] ?? {}).map(([key, entry]) => [
      key,
      entry.view === null
        ? entry
        : {
            ...entry,
            view: {
              ...entry.view,
              title: pr.title,
              state: pr.state,
              isDraft: false,
              isAutoMerge: pr.isAutoMerge === true,
              mergeable: true,
              canMergeAtOnce: false,
              reviewDecision: pr.reviewDecision,
              headSha: pr.headSha ?? null,
              mergedAt: pr.mergedAt ?? null,
              reviewers: reviewersOf({ phase }),
              checks: { read: 'ok', error: null, runs },
            },
          },
    ]),
  );

export const showStoryBranch = ({ phase }: PhaseParams): void => {
  const isClean = phase === 'clean';
  useAppStore.setState((state) => {
    const github = state.sessionGithub[SESSION_ID];
    const known = github?.pr ?? null;
    if (github === undefined || known === null || github.detail === null) {
      return {};
    }
    const runs = storyChecksOf({ passed: PASSED[phase] });
    const pr = requestOf({ phase, pr: known });
    const isAnswered = hasReached({ phase, by: 'pushed' });
    const detail = {
      ...github.detail,
      comments: github.detail.comments.map((comment) => ({ ...comment, resolved: isAnswered })),
      reviews: reviewsOf({ phase }),
      reviewRequests: isAnswered ? [] : [REQUEST],
      checks: runs,
      checksRead: 'ok' as const,
      checksError: null,
    };
    const patched = applyMountGithub({
      state,
      sessionId: SESSION_ID,
      mountId: MOUNT_ID,
      github: {
        mountId: MOUNT_ID,
        projectId: MOUNT.projectId,
        revision: MOUNT.revision,
        repository: 'harborline/payments-api',
        host: 'github.com',
        branch: MOUNT.branch,
        prs: [pr],
        links: [],
        pr,
        linkedIssues: [],
        fetchedAt: nowIso({}),
        failedAt: null,
        loading: false,
        error: null,
        detail,
        detailFetchedAt: nowIso({}),
        detailLoading: false,
        detailError: null,
      },
    });
    return {
      ...patched,
      sessionGithub: { ...state.sessionGithub, [SESSION_ID]: { ...github, pr, detail } },
      pullRequestViews: {
        ...state.pullRequestViews,
        [SESSION_ID]: viewsOf({ state, phase, pr, runs }),
      },
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [SESSION_ID]: isClean ? [] : [MOUNT],
      },
      sessionMounts: {
        ...state.sessionMounts,
        [SESSION_ID]: [storyMountView({ isAttached: !isClean })],
      },
      sessionActiveMount: { ...state.sessionActiveMount, [SESSION_ID]: isClean ? null : MOUNT_ID },
      sessionResolveThreads: {
        ...state.sessionResolveThreads,
        [SESSION_ID]: (state.sessionResolveQueueItems[SESSION_ID] ?? []).map(
          (entry) => entry.thread,
        ),
      },
      deletedBranches: {
        ...state.deletedBranches,
        [SESSION.workspaceId]: isClean ? [storyDeletedBranch({ at: nowIso({}) })] : [],
      },
    };
  });
};
