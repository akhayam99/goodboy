import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { JiraTaskKind } from '../trackerCreateTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly placeId: string;
};

export const readJiraTaskKind = async ({
  workspaceId,
  projectId,
  placeId,
}: Params): Promise<JiraTaskKind> =>
  invokeCommand<JiraTaskKind>('jira_issue_kind', { workspaceId, projectId, container: placeId });
