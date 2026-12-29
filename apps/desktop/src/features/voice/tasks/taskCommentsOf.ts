import type { InboxRecord } from '../../inbox/types';
import { recordRepoPath } from '../../inbox/repoProjectsOf';
import { bitbucketListPullRequestComments } from '../../integrations/bitbucket/client';
import { ghCommentsInRepo } from '../../integrations/github/github';
import {
  gitlabListIssueDiscussions,
  gitlabListMrDiscussions,
  type GitlabMrDiscussion,
} from '../../integrations/gitlab/client';
import { jiraListComments } from '../../integrations/jira/client';
import { linearFetchIssueComments } from '../../integrations/linear/client';
import { NoPlaceError } from './hosts/NoPlaceError';
import type { TaskComment, TaskScope } from './types';

type Params = {
  readonly scope: TaskScope;
  readonly record: InboxRecord;
};

type DiscussionsParams = {
  readonly discussions: ReadonlyArray<GitlabMrDiscussion>;
};

const notesOf = ({ discussions }: DiscussionsParams): ReadonlyArray<TaskComment> =>
  discussions
    .flatMap(({ notes }) => notes)
    .filter((note) => !note.system)
    .map((note) => ({ who: note.author?.name ?? '', text: note.body, at: note.createdAt }));

export const taskCommentsOf = async ({
  scope,
  record,
}: Params): Promise<ReadonlyArray<TaskComment>> => {
  const { payload } = record;
  const { workspaceId } = scope;
  switch (payload.provider) {
    case 'linear': {
      const comments = await linearFetchIssueComments({ workspaceId, issueId: payload.issue.id });
      return comments.map(({ user, body, createdAt }) => ({
        who: user?.name ?? '',
        text: body,
        at: createdAt,
      }));
    }
    case 'jira': {
      if (scope.jira === null) {
        throw new NoPlaceError('Jira has no project here');
      }
      const comments = await jiraListComments({
        workspaceId,
        siteUrl: scope.jira.siteUrl,
        email: scope.jira.email,
        issueKey: payload.issue.key,
      });
      return comments.map(({ author, body, created }) => ({
        who: author?.displayName ?? '',
        text: body,
        at: created,
      }));
    }
    case 'github': {
      const repo = recordRepoPath({ host: 'github', url: record.url });
      if (repo === null) {
        throw new NoPlaceError('no repository in the address');
      }
      const number = payload.kind === 'pr' ? payload.pr.number : payload.issue.number;
      const comments = await ghCommentsInRepo({ repo, issueNumber: number, workspaceId });
      return comments.map(({ author, body, createdAt }) => ({
        who: author,
        text: body,
        at: createdAt,
      }));
    }
    case 'gitlab': {
      const projectPath = recordRepoPath({ host: 'gitlab', url: record.url });
      if (projectPath === null || scope.gitlabHost === null) {
        throw new NoPlaceError('no project in the address');
      }
      const target = { workspaceId, host: scope.gitlabHost, projectPath };
      const discussions =
        payload.kind === 'mr'
          ? await gitlabListMrDiscussions({ ...target, mrIid: payload.mr.iid })
          : await gitlabListIssueDiscussions({ ...target, issueIid: payload.issue.iid });
      return notesOf({ discussions });
    }
    case 'bitbucket': {
      if (payload.repo === null) {
        throw new NoPlaceError('no repository for this pull request');
      }
      const comments = await bitbucketListPullRequestComments({
        ...payload.repo,
        pullRequestId: payload.pullRequest.id,
      });
      return comments
        .filter((comment) => !comment.deleted)
        .map(({ user, body, createdOn }) => ({
          who: user?.displayName ?? '',
          text: body,
          at: createdOn,
        }));
    }
    case 'sentry':
      return [];
    default: {
      const exhaustive: never = payload;
      return exhaustive;
    }
  }
};
