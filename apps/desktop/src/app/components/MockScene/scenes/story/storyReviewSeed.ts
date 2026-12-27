import { STANDING_SLOT } from '@goodboy/core/context';
import type { ProviderId, SessionExternalTask, SessionId } from '@goodboy/types';
import type { AppStore } from '../../../../../store/store';
import { useAppStore } from '../../../../../store';
import { nowIso } from '../../../../../store/slices/project-mounts/nowIso';
import { FIX_RUN_MOUNT, MOUNT_TARGET, SESSION, SESSION_ID, seedResolveScene } from '../resolveSeed';
import { STORY_ISSUE, STORY_REVIEW } from './storyContent';
import { storyReviewProject } from './storyReviewProject';

export const STORY_REVIEW_SESSION_ID = SESSION_ID;
export const STORY_REVIEW_MOUNT_ID = MOUNT_TARGET.mountId;
export const STORY_REVIEW_SESSION = { ...SESSION, goal: STORY_ISSUE.title };

const OPENED_MS_AGO = 6 * 60_000;

const STORY_AGENTS: ReadonlySet<ProviderId> = new Set<ProviderId>(['anthropic', 'codex', 'cursor']);

const PR_AUTHOR = { login: 'dana-r', name: 'Dana R.', avatarUrl: null };

type ViewsParams = {
  readonly views: AppStore['pullRequestViews'][SessionId];
  readonly at: string;
};

const reviewViewsOf = ({ views, at }: ViewsParams): AppStore['pullRequestViews'][SessionId] =>
  Object.fromEntries(
    Object.entries(views).map(([key, entry]) => [
      key,
      entry.view === null
        ? entry
        : {
            ...entry,
            view: {
              ...entry.view,
              author: PR_AUTHOR,
              createdAt: at,
              title: STORY_REVIEW.prTitle,
              commits: entry.view.commits.map((commit) => ({
                ...commit,
                author: PR_AUTHOR.login,
                committedAt: at,
              })),
            },
          },
    ]),
  );

export const seedStoryReview = (): void => {
  seedResolveScene({ expandedThreadId: null });
  const at = nowIso({});
  useAppStore.setState((state) => {
    const [workspace] = state.workspaces;
    const github = state.sessionGithub[SESSION_ID];
    const task: SessionExternalTask = {
      sessionId: SESSION_ID,
      provider: 'linear',
      externalId: 'demo-story-linear-hbl-412',
      identifier: STORY_ISSUE.identifier,
      url: 'https://example.invalid/linear/HBL-412',
      title: STORY_ISSUE.title,
      createdAt: at,
    };
    return {
      providers: state.providers.map((provider) =>
        STORY_AGENTS.has(provider.id) ? { ...provider, connection: 'connected' } : provider,
      ),
      projects:
        workspace === undefined ? [] : [storyReviewProject({ at, overrides: workspace.overrides })],
      sessions: state.sessions.map((session) =>
        session.id === SESSION_ID ? STORY_REVIEW_SESSION : session,
      ),
      sessionSlots: {
        ...state.sessionSlots,
        [SESSION_ID]: [
          { key: 'goal', value: STORY_ISSUE.title, enabled: true },
          {
            key: STANDING_SLOT,
            value: JSON.stringify({
              text: 'The fix is written and the pull request is open. It waits for your review.',
              at,
            }),
            enabled: true,
          },
        ],
      },
      sessionResolveQueueItems: { ...state.sessionResolveQueueItems, [SESSION_ID]: [] },
      sessionResolveAttempts: { ...state.sessionResolveAttempts, [SESSION_ID]: [] },
      sessionResolveCandidates: {
        ...state.sessionResolveCandidates,
        [SESSION_ID]: (state.sessionResolveCandidates[SESSION_ID] ?? []).map((entry) => ({
          ...entry,
          items: [],
        })),
      },
      diffComments: { ...state.diffComments, [SESSION_ID]: [] },
      sessionResolvePublications: { ...state.sessionResolvePublications, [SESSION_ID]: [] },
      sessionResolveSourceSnapshots: { ...state.sessionResolveSourceSnapshots, [SESSION_ID]: {} },
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [SESSION_ID]: [] },
      sessionExternalTasks: { ...state.sessionExternalTasks, [SESSION_ID]: [task] },
      sessionProjectMounts: {
        ...state.sessionProjectMounts,
        [SESSION_ID]: [{ ...FIX_RUN_MOUNT, baseBranch: 'main' }],
      },
      sessionGithub:
        github === undefined || github.detail === null || github.pr === null
          ? state.sessionGithub
          : {
              ...state.sessionGithub,
              [SESSION_ID]: {
                ...github,
                pr: {
                  ...github.pr,
                  author: { login: PR_AUTHOR.login, avatarUrl: PR_AUTHOR.avatarUrl },
                  title: STORY_REVIEW.prTitle,
                },
                detail: { ...github.detail, comments: [] },
              },
            },
      pullRequestViews: {
        ...state.pullRequestViews,
        [SESSION_ID]: reviewViewsOf({
          at: new Date(Date.now() - OPENED_MS_AGO).toISOString(),
          views: state.pullRequestViews[SESSION_ID] ?? {},
        }),
      },
      branchThreadId: { ...state.branchThreadId, [SESSION_ID]: null },
    };
  });
};
