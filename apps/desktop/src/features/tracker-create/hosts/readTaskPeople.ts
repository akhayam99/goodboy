import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { TaskHostId, TaskPerson } from '../trackerCreateTypes';

type Params = {
  readonly hostId: TaskHostId;
  readonly workspaceId: WorkspaceId;
  readonly projectId: ProjectId | null;
  readonly placeId: string;
};

type People = ReadonlyArray<TaskPerson>;

export const readTaskPeople = async ({
  hostId,
  workspaceId,
  projectId,
  placeId,
}: Params): Promise<People> => {
  const args = { workspaceId, projectId, container: placeId };
  switch (hostId) {
    case 'linear':
      return invokeCommand<People>('linear_issue_people', args);
    case 'jira':
      return invokeCommand<People>('jira_issue_people', args);
    case 'gitlab':
      return invokeCommand<People>('gitlab_issue_people', args);
    case 'github':
      return invokeCommand<People>('github_issue_people', args);
    default: {
      const unreachable: never = hostId;
      return unreachable;
    }
  }
};
