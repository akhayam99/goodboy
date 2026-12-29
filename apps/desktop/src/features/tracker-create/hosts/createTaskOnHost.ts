import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { CreatedTask, TaskHostId } from '../trackerCreateTypes';

type TaskWrite = {
  readonly container: string;
  readonly typeId: string | null;
  readonly title: string;
  readonly body: string;
  readonly assigneeId: string | null;
  readonly requestId: string;
  readonly source: string;
  readonly knownUrls: ReadonlyArray<string>;
};

type Params = {
  readonly hostId: TaskHostId;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly draft: TaskWrite;
};

export const createTaskOnHost = async ({
  hostId,
  workspaceId,
  projectId,
  draft,
}: Params): Promise<CreatedTask> => {
  const args = { workspaceId, projectId, draft };
  switch (hostId) {
    case 'linear':
      return invokeCommand<CreatedTask>('linear_create_issue', args);
    case 'jira':
      return invokeCommand<CreatedTask>('jira_create_issue', args);
    case 'gitlab':
      return invokeCommand<CreatedTask>('gitlab_create_issue', args);
    case 'github':
      return invokeCommand<CreatedTask>('github_create_issue', args);
    default: {
      const unreachable: never = hostId;
      return unreachable;
    }
  }
};
