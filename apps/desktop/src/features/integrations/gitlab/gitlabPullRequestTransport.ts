import { PullRequestPortError, type GitlabPullRequestTransport } from '@goodboy/core/review-source';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { staleHeadErrorOf } from '../../../shared/lib/staleHeadErrorOf';
import { pullRequestFailureKindOf } from '../../../shared/lib/pullRequestFailureKindOf';
import { gitlabFailureOf } from './classifyGitlabFailure';
import {
  gitlabGetMr,
  gitlabCancelAutoMerge,
  gitlabCreateMrNote,
  gitlabListMrDiscussions,
  gitlabReplyToMrDiscussion,
  gitlabMergeMr,
  gitlabMrApprovalState,
  gitlabMrCommits,
  gitlabMrDiff,
  gitlabMrPipelineJobs,
  gitlabProjectMergeMethods,
  gitlabSearchProjectUsers,
  gitlabUpdateMr,
  gitlabUpdateMrState,
} from './client';
import { gitlabProjectBranches } from './gitlabProjectBranches';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projectId?: ProjectId;
  readonly host: string;
  readonly projectPath: string;
  readonly mrIid: number;
};

const gitlabPortErrorOf = ({ error }: { readonly error: unknown }): PullRequestPortError => {
  if (error instanceof PullRequestPortError) {
    return error;
  }
  const stale = staleHeadErrorOf({ error });
  if (stale !== null) {
    return stale;
  }
  const failure = gitlabFailureOf({ error });
  const details = failure.body.trim();
  return new PullRequestPortError({
    kind: pullRequestFailureKindOf({ kind: failure.kind }),
    message: details === '' ? 'GitLab did not answer' : details,
    details,
  });
};

const guarded = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error) {
    throw gitlabPortErrorOf({ error });
  }
};

export const gitlabPullRequestTransport = ({
  workspaceId,
  projectId,
  host,
  projectPath,
  mrIid,
}: Params): GitlabPullRequestTransport => {
  const project = {
    workspaceId,
    host,
    projectPath,
    ...(projectId === undefined ? {} : { projectId }),
  };
  const target = { ...project, mrIid };
  return {
    readMergeRequest: () => guarded(() => gitlabGetMr(target)),
    readCommits: () => guarded(() => gitlabMrCommits(target)),
    readChanges: () =>
      guarded(() => gitlabMrDiff(workspaceId, host, projectPath, mrIid, projectId)),
    readApprovals: () => guarded(() => gitlabMrApprovalState(target)),
    readPipelineJobs: () => guarded(() => gitlabMrPipelineJobs(target)),
    updateMergeRequest: ({ title, description, reviewerIds, targetBranch }) =>
      guarded(async () => {
        const updated = await gitlabUpdateMr({
          ...target,
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
          ...(reviewerIds === undefined ? {} : { reviewerIds }),
          ...(targetBranch === undefined ? {} : { targetBranch }),
        });
        if (targetBranch !== undefined && updated.targetBranch !== targetBranch) {
          const message = `GitLab kept the target ${updated.targetBranch}`;
          throw new PullRequestPortError({ kind: 'failed', message, details: message });
        }
      }),
    setState: ({ stateEvent }) =>
      guarded(async () => {
        await gitlabUpdateMrState({ ...target, stateEvent });
      }),
    merge: ({ method, expectedHeadSha }) =>
      guarded(async () => {
        await gitlabMergeMr({ ...target, method, expectedHeadSha });
      }),
    cancelAutoMerge: () => guarded(() => gitlabCancelAutoMerge(target)),
    projectMergeSettings: () => guarded(() => gitlabProjectMergeMethods(project)),
    readDiscussions: () =>
      guarded(async () => {
        const discussions = await gitlabListMrDiscussions(target);
        return discussions.map(({ id, notes }) => ({
          id,
          notes: notes.map(({ system: isSystem, resolvable: isResolvable, ...note }) => ({
            ...note,
            isSystem,
            isResolvable,
          })),
        }));
      }),
    createNote: ({ body, replyTo }) =>
      guarded(() =>
        replyTo === null
          ? gitlabCreateMrNote(workspaceId, host, projectPath, mrIid, body, projectId)
          : gitlabReplyToMrDiscussion({ ...target, discussionId: replyTo, body }),
      ),
    listBranches: () => guarded(() => gitlabProjectBranches(project)),
    searchUsers: ({ query }) => guarded(() => gitlabSearchProjectUsers({ ...project, query })),
  };
};
