import { hostActionLabelOf, type HostActionOutcome } from '@goodboy/core/auto';
import {
  createIssueComment,
  deleteRemoteBranch,
  listIssueComments,
  listOpenPullRequestRefs,
  readDefaultBranch,
  readPullRequestBase,
  retargetPullRequest,
} from '@goodboy/core/github';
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
import { closeHostAction } from './closeHostAction';
import { performAreaAction } from './performAreaAction';
import { offerRetargetUndo } from './offerRetargetUndo';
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
  if (action.kind === 'renameBranch' || action.kind === 'dropArea') {
    return performAreaAction({ getState, sessionId, action, workMountId: params.mountId });
  }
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
  const repoSlug = getState().mountGithub?.[mountId]?.repository ?? '';
  const isBranchOnly = action.kind === 'deleteBranch';
  let prNumber: number | null = null;
  if (!isBranchOnly) {
    const live = liveHostOf({ getState, sessionId, mountId: params.mountId });
    try {
      await live?.refresh();
      prNumber = (await live?.port()?.read())?.number ?? null;
    } catch (error) {
      return { kind: 'failed', line: `Could not ${label}: ${formatError(error)}` };
    }
  }
  if (repoSlug === '') {
    return { kind: 'failed', line: `Could not ${label}: this mount has no GitHub repository` };
  }
  if (!isBranchOnly && prNumber === null) {
    return { kind: 'failed', line: `Could not ${label}: ${NO_PULL_REQUEST}` };
  }
  const pullRequestNumber = prNumber ?? 0;
  if (action.kind === 'close') {
    return closeHostAction({
      closePr: getState().closePr,
      sessionId,
      mountId,
      prNumber: pullRequestNumber,
      label,
    });
  }
  const repo = getSessionRepo({ get: getState, sessionId, mountId });
  const options = {
    cwd: repo?.repoRoot,
    workspaceId: session.workspaceId,
    projectId: repo?.projectId,
  };
  const runner = tauriGhRunner;
  const source = githubReviewSource({
    runner,
    repo: repoSlug,
    prNumber: pullRequestNumber,
    prUrl: null,
    options,
  });
  const outcome = await publishHostAction({
    action,
    key,
    isConfirmed: params.isConfirmed === true,
    publisher: {
      listComments: async () =>
        (
          await listIssueComments({
            runner,
            repoSlug,
            issueNumber: pullRequestNumber,
            opts: options,
          })
        ).map((comment) => comment.body),
      createComment: async ({ body }) => {
        await createIssueComment({
          runner,
          repoSlug,
          issueNumber: pullRequestNumber,
          body,
          opts: options,
        });
      },
      listThreads: () => source.listThreads(),
      reply: async ({ threadId, body }) => {
        await source.reply({ providerThreadId: threadId, body });
      },
      resolve: async ({ threadId }) => {
        await source.resolve({ providerThreadId: threadId });
      },
      readBase: async () =>
        (
          await readPullRequestBase({
            runner,
            repoSlug,
            prNumber: pullRequestNumber,
            opts: options,
          })
        ).base,
      retarget: async ({ base }) => {
        await retargetPullRequest({
          runner,
          repoSlug,
          prNumber: pullRequestNumber,
          base,
          opts: options,
        });
      },
      readDefaultBranch: () => readDefaultBranch({ runner, repoSlug, opts: options }),
      listOpenPullRequests: () => listOpenPullRequestRefs({ runner, repoSlug, opts: options }),
      deleteBranch: async ({ name }) => {
        await deleteRemoteBranch({ runner, repoSlug, branch: name, opts: options });
      },
    },
  });
  if (action.kind === 'retarget' && outcome.kind === 'done' && outcome.previousBase !== undefined) {
    offerRetargetUndo({
      undoable: getState().undoable,
      runner,
      repoSlug,
      prNumber: pullRequestNumber,
      from: outcome.previousBase,
      to: action.base,
      options,
    });
  }
  return outcome;
};
