import { hostActionLabelOf, type HostActionOutcome } from '@goodboy/core/auto';
import { createIssueComment, listIssueComments } from '@goodboy/core/github';
import { githubReviewSource } from '@goodboy/core/review-source';
import { brandId, type MountId } from '@goodboy/types';
import { tauriGhRunner } from '../../../../features/integrations/github/github';
import { sessionMountTargets } from '../../../slices/project-mounts/mountRequests';
import { mountRequestHostOf } from '../../../slices/review-source/mountRequestHostOf';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import { getSessionRepo } from '../../../slices/worktrees/getSessionRepo';
import type { AppStore } from '../../../store';
import type { PerformHostActionParams } from '../ports';
import { formatError } from '@goodboy/ui';
import { liveHostOf } from '../livePullRequest/liveHostOf';
import { publishHostAction } from './publishHostAction';

type Params = Readonly<{
  getState: () => AppStore;
  params: PerformHostActionParams;
}>;

const NO_PULL_REQUEST = 'no pull request is open on this mount';

export const performHostAction = async ({
  getState,
  params,
}: Params): Promise<HostActionOutcome> => {
  const { action, key, sessionId } = params;
  const label = hostActionLabelOf({ action });
  const mountId = brandId<MountId>({ value: params.mountId });
  const session = sessionById(getState().sessions, sessionId);
  const target = sessionMountTargets({ state: getState(), sessionId }).find(
    (candidate) => candidate.id === mountId,
  );
  if (session === undefined || target === undefined) {
    return {
      kind: 'failed',
      line: `Could not ${label}: this mount is not part of the conversation`,
    };
  }
  const host = mountRequestHostOf({
    state: getState(),
    workspaceId: session.workspaceId,
    mount: target,
  });
  if (host !== 'github') {
    return { kind: 'unsupported', line: `Did not ${label}: ${host} has no publisher for it yet` };
  }
  const live = liveHostOf({ getState, sessionId, mountId: params.mountId });
  let prNumber: number | null = null;
  try {
    await live?.refresh();
    prNumber = (await live?.port()?.read())?.number ?? null;
  } catch (error) {
    return { kind: 'failed', line: `Could not ${label}: ${formatError(error)}` };
  }
  const repoSlug = getState().mountGithub?.[mountId]?.repository ?? '';
  if (prNumber === null || repoSlug === '') {
    return { kind: 'failed', line: `Could not ${label}: ${NO_PULL_REQUEST}` };
  }
  const repo = getSessionRepo({ get: getState, sessionId, mountId });
  const options = {
    cwd: repo?.repoRoot,
    workspaceId: session.workspaceId,
    projectId: repo?.projectId,
  };
  const runner = tauriGhRunner;
  const source = githubReviewSource({ runner, repo: repoSlug, prNumber, prUrl: null, options });
  return publishHostAction({
    action,
    key,
    publisher: {
      listComments: async () =>
        (await listIssueComments({ runner, repoSlug, issueNumber: prNumber, opts: options })).map(
          (comment) => comment.body,
        ),
      createComment: async ({ body }) => {
        await createIssueComment({ runner, repoSlug, issueNumber: prNumber, body, opts: options });
      },
      listThreads: () => source.listThreads(),
      reply: async ({ threadId, body }) => {
        await source.reply({ providerThreadId: threadId, body });
      },
      resolve: async ({ threadId }) => {
        await source.resolve({ providerThreadId: threadId });
      },
    },
  });
};
