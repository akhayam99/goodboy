import type { WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { GitlabIssue } from './client';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly host: string;
  readonly projectPath: string;
  readonly text: string;
  readonly state: 'open' | 'done' | 'all';
  readonly isMine: boolean;
};

export const gitlabSearchIssues = async ({
  workspaceId,
  host,
  projectPath,
  text,
  state,
  isMine,
}: Params): Promise<ReadonlyArray<GitlabIssue>> =>
  invokeCommand<ReadonlyArray<GitlabIssue>>('gitlab_search_issues', {
    workspaceId,
    host,
    projectPath,
    text,
    state,
    isMine,
  });
