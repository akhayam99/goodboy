import type { Project } from '@goodboy/types';
import type { ProjectGroups } from './groupProjects';

type Params = {
  readonly order: ProjectGroups;
  readonly projects: ReadonlyArray<Project>;
};

type LiveParams = {
  readonly group: ReadonlyArray<Project>;
};

export const liveInOrder = ({ order, projects }: Params): ProjectGroups => {
  const byId = new Map(projects.map((project) => [project.id, project]));
  const liveOf = ({ group }: LiveParams): ReadonlyArray<Project> =>
    group.flatMap((project) => byId.get(project.id) ?? []);
  return {
    starred: liveOf({ group: order.starred }),
    all: liveOf({ group: order.all }),
    isAllFirst: order.isAllFirst,
  };
};
