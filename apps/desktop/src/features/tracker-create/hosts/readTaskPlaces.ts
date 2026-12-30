import type { WorkspaceId } from '@goodboy/types';
import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { TaskHost, TaskPlace } from '../trackerCreateTypes';
import { readProjectPlaces } from './readProjectPlaces';

type Params = {
  readonly host: TaskHost;
  readonly workspaceId: WorkspaceId;
};

type Listed = {
  readonly places: ReadonlyArray<TaskPlace>;
  readonly isCut: boolean;
};

export type TaskPlaces = Listed & {
  readonly usualId: string | null;
};

const readHostPlaces = async ({ host, workspaceId }: Params): Promise<Listed> => {
  const args = { workspaceId, projectId: host.projectId };
  switch (host.id) {
    case 'linear':
      return invokeCommand<Listed>('linear_issue_places', args);
    case 'jira':
      return invokeCommand<Listed>('jira_issue_places', args);
    case 'gitlab':
      return invokeCommand<Listed>('gitlab_issue_places', args);
    case 'github':
      return invokeCommand<Listed>('github_issue_places', args);
    default: {
      const unreachable: never = host.id;
      return unreachable;
    }
  }
};

export const readTaskPlaces = async ({ host, workspaceId }: Params): Promise<TaskPlaces> => {
  const [projects, listed] = await Promise.all([
    readProjectPlaces({ host, workspaceId }),
    readHostPlaces({ host, workspaceId }),
  ]);
  const listedById = new Map(listed.places.map((place) => [place.id.toLowerCase(), place]));
  const own = new Set(projects.map((place) => listedById.get(place.id.toLowerCase()) ?? place));
  const places = [...new Set([...own, ...listed.places])];
  const only = places.length === 1 ? places[0] : own.size === 1 ? [...own][0] : undefined;
  return { places, isCut: listed.isCut, usualId: only?.id ?? host.usualPlaceId };
};
